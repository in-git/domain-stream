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
package vip.xiaonuo.common.result;

import lombok.Getter;
import lombok.Setter;

/**
 * IP 归属地解析结果
 *
 * @author domain-stream
 * @date 2026/11/30
 */
@Getter
@Setter
public class IpRegion {

    /** 展示文案，可直接给前端显示 */
    private String display;

    /** 国家 */
    private String country;

    /** 省份 */
    private String province;

    /** 城市 */
    private String city;

    /** 运营商 / 数据中心 */
    private String isp;

    /** 是否代理/VPN/机房出口 */
    private boolean proxy;

    /** 代理类型：VPN/PROXY/TOR/HOSTING/CLOUD/UNKNOWN，非代理为空 */
    private String proxyType;

    /** 是否为本地或内网 IP */
    private boolean local;

    public static IpRegion local(String display) {
        IpRegion region = new IpRegion();
        region.setDisplay(display);
        region.setCountry("");
        region.setProvince("");
        region.setCity("");
        region.setIsp("");
        region.setLocal(true);
        region.setProxy(false);
        return region;
    }

    public static IpRegion unknown() {
        IpRegion region = new IpRegion();
        region.setDisplay("未知");
        region.setProxy(false);
        return region;
    }
}
