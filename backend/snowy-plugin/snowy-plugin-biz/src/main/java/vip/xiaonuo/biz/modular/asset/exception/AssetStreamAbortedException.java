package vip.xiaonuo.biz.modular.asset.exception;

/**
 * SSE 流式任务被客户端中断（用户点击停止采集或关闭页面）
 *
 * @author domain-stream
 * @date 2026/11/30
 */
public class AssetStreamAbortedException extends RuntimeException {

    public AssetStreamAbortedException() {
        super("客户端已断开连接");
    }
}
