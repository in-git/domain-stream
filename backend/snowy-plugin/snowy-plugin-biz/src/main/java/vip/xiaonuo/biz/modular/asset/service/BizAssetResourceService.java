package vip.xiaonuo.biz.modular.asset.service;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import vip.xiaonuo.biz.modular.asset.param.BizAssetCollectUrlParam;
import vip.xiaonuo.biz.modular.asset.param.BizAssetResourcePageParam;
import vip.xiaonuo.biz.modular.asset.vo.AssetCollectEventVo;
import vip.xiaonuo.biz.modular.asset.vo.BizAssetResourceCountVo;
import vip.xiaonuo.biz.modular.asset.vo.BizAssetResourceVo;

import java.util.List;
import java.util.function.Consumer;

/**
 * 远端素材资源服务
 *
 * @author domain-stream
 * @date 2026/11/23
 */
public interface BizAssetResourceService {

    Page<BizAssetResourceVo> page(BizAssetResourcePageParam param);

    /** 一次返回各资源类型数量与已加入素材中心数量，避免前端反复调用分页接口取统计 */
    BizAssetResourceCountVo count();

    /** 把选中的远端素材下载并写入素材中心本地文件库，categoryCode 为空时按资源类型取默认分类 */
    void addToMaterial(List<String> ids, String categoryCode);

    /** 一键把资源库全部素材入库，已入库且有本地文件的自动跳过，通过 emitter 推送进度 */
    void addAllToMaterial(String categoryCode, Consumer<AssetCollectEventVo> emitter);

    /** 从资源库删除记录（逻辑删除，不删除已加入素材中心的文件） */
    void delete(List<String> ids);

    /** 按用户输入的网址采集资源：下载后写入素材中心，并在素材资源库登记 */
    String collectUrl(BizAssetCollectUrlParam param);

    /** 流式采集：网页地址会抽取真实资源直链，逐个入库并推送进度 */
    void collectUrlStream(BizAssetCollectUrlParam param, Consumer<AssetCollectEventVo> emitter);

    /** 远程图片按需代理，不落地缓存 */
    byte[] proxy(String id, boolean full);

    /** 根据资源后缀推断代理响应的 Content-Type */
    String contentType(String id);
}
