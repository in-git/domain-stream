/*
 * Copyright [2022] [https://www.xiaonuo.vip]
 *
 * Snowy采用APACHE LICENSE 2.0开源协议，您在使用过程中，需要注意以下几点：
 *
 * 1.请不要删除和修改根目录下的LICENSE文件。
 * 2.请不要删除和修改Snowy源码头部的版权声明。
 * 3.本项目代码可免费商业使用，商业使用请保留源码和相关描述文件的项目出处，作者声明等。
 * 4.分发源码时候，请注明软件出处 https://www.xiaonuo.vip
 * 5.不可二次分发开源参与同类竞品，如有想法可联系团队xiaonuobase@qq.com商议合作。
 * 6.若您的项目无法满足以上几点，需要更多功能代码，获取Snowy商业授权许可，请在官网购买授权，地址为 https://www.xiaonuo.vip
 */
package vip.xiaonuo.common.service;

import cn.hutool.core.io.FileUtil;
import cn.hutool.core.util.StrUtil;
import com.maxmind.geoip2.DatabaseReader;
import com.maxmind.geoip2.model.AnonymousIpResponse;
import com.maxmind.geoip2.model.CityResponse;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.lionsoul.ip2region.xdb.Searcher;
import org.springframework.stereotype.Service;
import vip.xiaonuo.common.prop.IpLocationProperties;
import vip.xiaonuo.common.result.IpRegion;
import vip.xiaonuo.common.util.CommonIpAddressUtil;

import java.io.File;
import java.io.InputStream;
import java.net.InetAddress;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * IP 归属地解析：国内用 ip2region，境外用 GeoIP2 City，代理/VPN 用 GeoIP2 Anonymous IP。
 * 结果缓存避免同一 IP 反复查询。
 *
 * @author domain-stream
 * @date 2026/11/30
 */
@Slf4j
@Service
public class IpLocationService {

    private static final String IP2REGION_DB_PATH = "/ip2region.xdb";

    /** 机房/云厂商关键词：ip2region 的 ISP 段命中即视为代理出口 */
    private static final List<String> HOSTING_KEYWORDS = Arrays.asList(
            "阿里云", "腾讯云", "华为云", "百度云", "京东云", "亚马逊", "微软云", "谷歌云",
            "数据中心", "机房", "idc", "aws", "azure", "google", "oracle", "digitalocean",
            "linode", "vultr", "cloudflare", "ovh", "hetzner");

    private final IpLocationProperties properties;

    /** 本地缓存：ip -> (结果, 过期时间) */
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();

    private Searcher ip2regionSearcher;
    private DatabaseReader geoipCityReader;
    private DatabaseReader geoipAnonymousReader;

    public IpLocationService(IpLocationProperties properties) {
        this.properties = properties;
    }

    @PostConstruct
    public void init() {
        initIp2region();
        initGeoIpCity();
        initGeoIpAnonymous();
        // 让静态工具类能委托到本实例
        CommonIpAddressUtil.setLocationService(this);
        log.info("IP 归属地服务初始化完成：ip2region={}，GeoIP2 City={}，GeoIP2 Anonymous={}",
                ip2regionSearcher != null, geoipCityReader != null, geoipAnonymousReader != null);
    }

    @PreDestroy
    public void destroy() {
        closeQuietly(geoipCityReader);
        closeQuietly(geoipAnonymousReader);
    }

    private void initIp2region() {
        try (InputStream inputStream = IpLocationService.class.getResourceAsStream(IP2REGION_DB_PATH)) {
            if (inputStream == null) {
                log.error(">>> 未找到 ip2region 数据库 {}", IP2REGION_DB_PATH);
                return;
            }
            byte[] cBuff = inputStream.readAllBytes();
            ip2regionSearcher = Searcher.newWithBuffer(cBuff);
        } catch (Exception e) {
            log.error(">>> ip2region 初始化异常", e);
        }
    }

    private void initGeoIpCity() {
        String path = properties.getGeoipCityDbPath();
        if (StrUtil.isBlank(path)) return;
        try {
            File dbFile = FileUtil.file(path);
            if (!FileUtil.exist(dbFile)) {
                log.warn(">>> GeoIP2 City 数据库不存在：{}，跳过境外精确定位", path);
                return;
            }
            geoipCityReader = new DatabaseReader.Builder(dbFile).build();
        } catch (Exception e) {
            log.warn(">>> GeoIP2 City 初始化失败，跳过：{}", e.getMessage());
        }
    }

    private void initGeoIpAnonymous() {
        String path = properties.getGeoipAnonymousDbPath();
        if (StrUtil.isBlank(path)) return;
        try {
            File dbFile = FileUtil.file(path);
            if (!FileUtil.exist(dbFile)) {
                log.warn(">>> GeoIP2 Anonymous IP 数据库不存在：{}，跳过代理识别", path);
                return;
            }
            geoipAnonymousReader = new DatabaseReader.Builder(dbFile).build();
        } catch (Exception e) {
            log.warn(">>> GeoIP2 Anonymous IP 初始化失败，跳过：{}", e.getMessage());
        }
    }

    /** 解析 IP 归属地，返回可直接展示的结果 */
    public IpRegion resolve(String rawIp) {
        String ip = normalizeIp(rawIp);
        if (StrUtil.isBlank(ip)) return IpRegion.unknown();
        if (isLocalIp(ip)) return IpRegion.local("本地/内网");

        CacheEntry cached = cache.get(ip);
        if (cached != null && cached.expiresAt > System.currentTimeMillis()) {
            return cached.region;
        }

        IpRegion region = doResolve(ip);
        if (cache.size() >= properties.getCacheSize()) cache.clear();
        cache.put(ip, new CacheEntry(region, System.currentTimeMillis() + properties.getCacheTtlHours() * 3600_000L));
        return region;
    }

    private IpRegion doResolve(String ip) {
        IpRegion region = new IpRegion();
        String country = "";
        String province = "";
        String city = "";
        String isp = "";

        // 1、ip2region：国内省市准确
        if (ip2regionSearcher != null) {
            try {
                String raw = ip2regionSearcher.search(ip);
                if (StrUtil.isNotBlank(raw)) {
                    String[] parts = raw.split("\\|", -1);
                    if (parts.length >= 5) {
                        country = clean(parts[0]);
                        province = clean(parts[2]);
                        city = clean(parts[3]);
                        isp = clean(parts[4]);
                    }
                }
            } catch (Exception e) {
                log.warn(">>> ip2region 查询 {} 失败：{}", ip, e.getMessage());
            }
        }

        // 2、GeoIP2 City：境外精确定位，中文优先
        boolean china = "中国".equals(country) || "China".equalsIgnoreCase(country);
        if (!china && geoipCityReader != null) {
            try {
                CityResponse response = geoipCityReader.city(InetAddress.getByName(ip));
                if (response != null) {
                    if (response.getCountry() != null) {
                        country = firstChinese(response.getCountry().getNames(), response.getCountry().getName());
                    }
                    if (response.getMostSpecificSubdivision() != null) {
                        province = firstChinese(response.getMostSpecificSubdivision().getNames(),
                                response.getMostSpecificSubdivision().getName());
                    }
                    if (response.getCity() != null) {
                        city = firstChinese(response.getCity().getNames(), response.getCity().getName());
                    }
                }
            } catch (Exception e) {
                log.debug(">>> GeoIP2 City 查询 {} 失败：{}", ip, e.getMessage());
            }
        }

        // 3、代理识别：GeoIP2 Anonymous IP 优先，ISP 关键词兜底
        String proxyType = detectProxy(ip);
        boolean isProxy = StrUtil.isNotBlank(proxyType);

        region.setCountry(country);
        region.setProvince(province);
        region.setCity(city);
        region.setIsp(isp);
        region.setProxy(isProxy);
        region.setProxyType(proxyType);
        region.setLocal(false);
        region.setDisplay(buildDisplay(region));
        return region;
    }

    /** GeoIP2 Anonymous IP 识别 VPN/代理/Tor/机房，失败时用 ISP 关键词兜底 */
    private String detectProxy(String ip) {
        if (geoipAnonymousReader != null) {
            try {
                AnonymousIpResponse response = geoipAnonymousReader.anonymousIp(InetAddress.getByName(ip));
                if (response != null) {
                    if (response.isTorExitNode()) return "TOR";
                    if (response.isAnonymousVpn()) return "VPN";
                    if (response.isResidentialProxy()) return "PROXY";
                    if (response.isPublicProxy()) return "PROXY";
                    if (response.isHostingProvider()) return "HOSTING";
                }
            } catch (Exception e) {
                log.debug(">>> GeoIP2 Anonymous 查询 {} 失败：{}", ip, e.getMessage());
            }
        }
        return detectProxyByIsp(ip);
    }

    /** 用 ip2region 的 ISP 段兜底识别云厂商/机房出口 */
    private String detectProxyByIsp(String ip) {
        if (ip2regionSearcher == null) return "";
        try {
            String raw = ip2regionSearcher.search(ip);
            if (StrUtil.isBlank(raw)) return "";
            String[] parts = raw.split("\\|", -1);
            if (parts.length < 5) return "";
            String isp = parts[4].toLowerCase(Locale.ROOT);
            for (String keyword : HOSTING_KEYWORDS) {
                if (isp.contains(keyword.toLowerCase(Locale.ROOT))) return "CLOUD";
            }
        } catch (Exception e) {
            log.debug(">>> ISP 代理识别 {} 失败：{}", ip, e.getMessage());
        }
        return "";
    }

    /** 展示文案：代理标明不可信，境外显示国家+城市 */
    private String buildDisplay(IpRegion region) {
        StringBuilder sb = new StringBuilder();
        if (region.isProxy()) {
            sb.append("代理出口");
            if (StrUtil.isNotBlank(region.getCountry())) sb.append("（").append(region.getCountry());
            if (StrUtil.isNotBlank(region.getCity())) sb.append(" ").append(region.getCity());
            if (StrUtil.isNotBlank(region.getCountry())) sb.append("）");
            sb.append(" · 位置不可信");
            return sb.toString();
        }
        if (StrUtil.isNotBlank(region.getProvince())) sb.append(region.getProvince());
        if (StrUtil.isNotBlank(region.getCity())) {
            if (sb.length() > 0) sb.append(" ");
            sb.append(region.getCity());
        }
        if (sb.length() == 0 && StrUtil.isNotBlank(region.getCountry())) sb.append(region.getCountry());
        return sb.length() > 0 ? sb.toString() : "未知";
    }

    private String firstChinese(Map<String, String> names, String fallback) {
        if (names == null) return StrUtil.blankToDefault(fallback, "");
        String zh = names.get("zh-CN");
        if (StrUtil.isNotBlank(zh)) return zh;
        return StrUtil.blankToDefault(fallback, "");
    }

    private String clean(String value) {
        if (value == null) return "";
        String v = value.trim();
        return "0".equals(v) ? "" : v;
    }

    /** 规范化 IP：去空格、去 IPv6 映射前缀 */
    private String normalizeIp(String rawIp) {
        if (StrUtil.isBlank(rawIp)) return "";
        String ip = rawIp.trim();
        if (ip.contains(",")) ip = ip.split(",")[0].trim();
        if (ip.toLowerCase(Locale.ROOT).startsWith("::ffff:")) {
            ip = ip.substring(7);
        }
        return ip;
    }

    /** 本地/内网/回环 IP */
    private boolean isLocalIp(String ip) {
        if ("127.0.0.1".equals(ip) || "0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip)
                || "localhost".equalsIgnoreCase(ip)) return true;
        if (ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("169.254.")) return true;
        if (ip.startsWith("172.")) {
            String[] parts = ip.split("\\.");
            if (parts.length >= 2) {
                try {
                    int second = Integer.parseInt(parts[1]);
                    if (second >= 16 && second <= 31) return true;
                } catch (NumberFormatException ignored) {
                    // 非法 IP 走正常解析
                }
            }
        }
        return false;
    }

    private void closeQuietly(AutoCloseable closeable) {
        if (closeable == null) return;
        try {
            closeable.close();
        } catch (Exception ignored) {
            // 关闭异常不影响退出
        }
    }

    private static class CacheEntry {
        private final IpRegion region;
        private final long expiresAt;

        private CacheEntry(IpRegion region, long expiresAt) {
            this.region = region;
            this.expiresAt = expiresAt;
        }
    }
}
