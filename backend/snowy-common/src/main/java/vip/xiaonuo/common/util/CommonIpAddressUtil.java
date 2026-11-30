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
package vip.xiaonuo.common.util;

import cn.hutool.core.net.Ipv4Util;
import cn.hutool.core.util.ObjectUtil;
import cn.hutool.core.util.StrUtil;
import cn.hutool.extra.servlet.JakartaServletUtil;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import vip.xiaonuo.common.result.IpRegion;
import vip.xiaonuo.common.service.IpLocationService;

/**
 * 根据ip地址定位工具类，离线方式
 * 参考地址：<a href="https://gitee.com/lionsoul/ip2region/tree/master/binding/java">ip2region</a>
 *
 * @author xuyuxiang
 * @date 2020/3/16 11:25
 */
@Slf4j
public class CommonIpAddressUtil {

    private static final String LOCAL_REMOTE_HOST = "0:0:0:0:0:0:0:1";

    /** 由 IpLocationService 在 Spring 初始化时注入，避免静态工具类重复解析 */
    private static volatile IpLocationService locationService;

    /**
     * 私有构造函数防止实例化
     */
    private CommonIpAddressUtil() {
    }

    /** 供 Spring Bean 注入解析器 */
    public static void setLocationService(IpLocationService service) {
        locationService = service;
    }

    /**
     * 获取客户端ip
     *
     * @author xuyuxiang
     * @date 2020/3/19 9:32
     */
    public static String getIp(HttpServletRequest request) {
        if (ObjectUtil.isEmpty(request)) {
            return Ipv4Util.LOCAL_IP;
        }
        try {
            // 优先从 X-Forwarded-For 取最左侧真实客户端 IP（经 Nginx 反向代理时）
            String forwarded = request.getHeader("X-Forwarded-For");
            if (StrUtil.isNotBlank(forwarded)) {
                String first = forwarded.split(",")[0].trim();
                if (StrUtil.isNotBlank(first)) return first;
            }
            String realIp = request.getHeader("X-Real-IP");
            if (StrUtil.isNotBlank(realIp)) return realIp.trim();
            String remoteHost = JakartaServletUtil.getClientIP(request);
            return LOCAL_REMOTE_HOST.equals(remoteHost) ? Ipv4Util.LOCAL_IP : remoteHost;
        } catch (Exception e) {
            log.error(">>> 获取客户端ip异常：", e);
            return Ipv4Util.LOCAL_IP;
        }
    }

    /**
     * 根据IP地址获取归属地展示文案（兼容旧调用）
     *
     * @author xuyuxiang
     * @date 2022/4/27 23:14
     */
    public static String getCityInfo(String ip) {
        IpRegion region = getRegion(ip);
        return region == null ? "未知" : StrUtil.blankToDefault(region.getDisplay(), "未知");
    }

    /** 获取完整归属地信息，未初始化时返回未知 */
    public static IpRegion getRegion(String ip) {
        if (locationService == null) return IpRegion.unknown();
        try {
            return locationService.resolve(ip);
        } catch (Exception e) {
            log.warn(">>> IP 归属地查询异常：{}", e.getMessage());
            return IpRegion.unknown();
        }
    }
}
