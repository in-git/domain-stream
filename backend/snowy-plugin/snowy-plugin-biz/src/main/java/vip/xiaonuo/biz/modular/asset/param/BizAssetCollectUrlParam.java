package vip.xiaonuo.biz.modular.asset.param;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 按网址采集素材参数
 *
 * @author domain-stream
 * @date 2026/11/27
 */
@Getter
@Setter
public class BizAssetCollectUrlParam {

    @Schema(description = "资源网址（http/https）", requiredMode = Schema.RequiredMode.REQUIRED)
    private String url;

    @Schema(description = "资源类型：IMAGE图片/VIDEO视频/SVG矢量图/ICON图标", requiredMode = Schema.RequiredMode.REQUIRED)
    private String type;

    @Schema(description = "自定义名称，为空则从网址推断")
    private String name;

    @Schema(description = "是否深度搜索本站内链，默认false")
    private Boolean deepSearch;

    @Schema(description = "深度搜索的站内链接层级：1 只扫入口页，2 再扫一层内链；默认2，最大5")
    private Integer deepDepth;

    @Schema(description = "是否启用图片尺寸约束，仅 IMAGE 类型生效")
    private Boolean imageSizeFilter;

    @Schema(description = "宽度最小值（含），1 表示不限下限")
    private Integer widthMin;

    @Schema(description = "宽度最大值（含），不超过 6000")
    private Integer widthMax;

    @Schema(description = "高度最小值（含），1 表示不限下限")
    private Integer heightMin;

    @Schema(description = "高度最大值（含），不超过 6000")
    private Integer heightMax;
}
