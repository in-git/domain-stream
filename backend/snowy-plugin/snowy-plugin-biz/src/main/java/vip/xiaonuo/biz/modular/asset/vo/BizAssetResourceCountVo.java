package vip.xiaonuo.biz.modular.asset.vo;

import lombok.Getter;
import lombok.Setter;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 远端素材数量统计：一次返回各类型数量与已加入素材中心数量
 *
 * @author domain-stream
 * @date 2026/11/30
 */
@Getter
@Setter
public class BizAssetResourceCountVo {

    /** 各资源类型数量，key 为 IMAGE/VIDEO/SVG/ICON 等 */
    private Map<String, Long> byType = new LinkedHashMap<>();

    /** 已加入素材中心的数量 */
    private long added;
}
