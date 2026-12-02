import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  parseSplashCanvas,
  splashFilterCss,
  type SplashNode,
  type SplashTextNode,
} from '../../../../lib/splashPreviewCanvas.ts';
import { previewFileUrl } from '../../../../lib/snowy.ts';

export interface SplashPreviewProps {
  values: Record<string, string>;
  orientation: 'pc' | 'mobile';
  title?: string;
  onComplete?: () => void;
}

/** 后台存储路径 -> 预览可访问地址；下载接口换成免登录流接口 */
function previewAssetUrl(raw?: string): string {
  const value = (raw || '').trim();
  if (!value) return '';
  if (/^(https?:|blob:|data:)/i.test(value)) return value;
  try {
    const u = new URL(value, window.location.origin);
    const id = u.searchParams.get('id');
    const sign = u.searchParams.get('sign');
    if (u.pathname.includes('/dev/file/download') && id && sign) {
      return previewFileUrl(
        `/public/file/stream?id=${encodeURIComponent(id)}&sign=${encodeURIComponent(sign)}`
      );
    }
  } catch {
    // 交给统一前缀处理
  }
  return previewFileUrl(value);
}

function scaled(value: number, designSize: number, viewportSize: number): number {
  if (!designSize) return value;
  return (value / designSize) * viewportSize;
}

function decorationCss(node: SplashTextNode): string {
  switch (node.decoration) {
    case 'under':
      return 'underline';
    case 'delete':
      return 'line-through';
    case 'under-delete':
      return 'underline line-through';
    default:
      return 'none';
  }
}

function nodeBaseStyle(node: SplashNode, doc: { width: number; height: number }): CSSProperties {
  return {
    position: 'absolute',
    left: scaled(node.x, doc.width, 100),
    top: scaled(node.y, doc.height, 100),
    width: scaled(node.width, doc.width, 100),
    height: scaled(node.height, doc.height, 100),
    transform: node.rotation ? `rotate(${node.rotation}deg)` : undefined,
    transformOrigin: 'center center',
    overflow: node.overflow ? 'visible' : 'hidden',
    visibility: node.visible === false ? 'hidden' : 'visible',
    filter: 'filter' in node ? splashFilterCss(node.filter) : undefined,
  };
}

export function SplashPreview({ values, orientation, title, onComplete }: SplashPreviewProps) {
  const doc = parseSplashCanvas(values.splashCanvas)?.[orientation] ?? null;
  const skipNode =
    doc?.nodes.find((node) => node.type === 'text' && node.fixed === 'skip') as
      | SplashTextNode
      | undefined;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const backgroundVideoUrl = doc?.backgroundVideo ? previewAssetUrl(doc.backgroundVideo) : '';
  /** 用地址标识视频就绪状态，换视频时自动退回图片 */
  const [readyBackgroundVideoUrl, setReadyBackgroundVideoUrl] = useState('');
  const backgroundVideoReady = !!backgroundVideoUrl && readyBackgroundVideoUrl === backgroundVideoUrl;
  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const update = () => setViewportWidth(node.clientWidth || 0);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  // 字号按实际预览容器宽度换算，放进设备模拟器时才不会被外层窗口宽度影响
  const fontWidth = viewportWidth || doc?.width || 390;

  const skipFontSize = skipNode && doc ? scaled(skipNode.fontSize, doc.width, fontWidth) : 14;
  const skipColor = skipNode?.color || '#FFFFFF';
  const skipText = skipNode?.text || '跳过';
  const skipStyle: CSSProperties = {
    position: 'absolute',
    zIndex: 20,
    left: skipNode ? `${scaled(skipNode.x, doc!.width, 100)}%` : 'auto',
    top: skipNode ? `${scaled(skipNode.y, doc!.height, 100)}%` : '16px',
    right: skipNode ? 'auto' : '16px',
    width: skipNode ? `${scaled(skipNode.width, doc!.width, 100)}%` : 'auto',
    height: skipNode ? `${scaled(skipNode.height, doc!.height, 100)}%` : 'auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: skipNode?.align === 'left' ? 'flex-start' : skipNode?.align === 'right' ? 'flex-end' : 'center',
    padding: skipNode ? 0 : '8px 14px',
    borderRadius: skipNode ? 0 : 999,
    background: skipNode ? 'transparent' : 'rgba(0,0,0,0.25)',
    border: 'none',
    color: skipColor,
    fontSize: skipFontSize,
    fontWeight: skipNode?.fontWeight || 400,
    fontFamily: 'inherit',
    cursor: 'pointer',
  };

  const legacyImageUrl = previewAssetUrl(
    orientation === 'pc'
      ? values.splashImageLandscapeUrl || values.splashImageUrl
      : values.splashImagePortraitUrl || values.splashImageLandscapeUrl || values.splashImageUrl
  );

  return (
    <div
      ref={rootRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: '100%',
        overflow: 'hidden',
        background: doc?.background || '#000000',
        color: '#FFFFFF',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      {doc ? (
        <>
          {(doc.backgroundImage || backgroundVideoUrl) && (
            <div style={{ position: 'absolute', inset: 0 }}>
              {doc.backgroundImage && (
                <img
                  src={previewAssetUrl(doc.backgroundImage)}
                  alt=""
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: doc.backgroundMode === 'cover' ? 'cover' : 'fill',
                    filter: splashFilterCss(doc.backgroundFilter),
                    pointerEvents: 'none',
                  }}
                />
              )}
              {backgroundVideoUrl && (
                <video
                  src={backgroundVideoUrl}
                  poster={previewAssetUrl(doc.backgroundVideoCover)}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                  onCanPlay={() => setReadyBackgroundVideoUrl(backgroundVideoUrl)}
                  onLoadedData={() => setReadyBackgroundVideoUrl(backgroundVideoUrl)}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: doc.backgroundMode === 'cover' ? 'cover' : 'fill',
                    filter: splashFilterCss(doc.backgroundFilter),
                    pointerEvents: 'none',
                    opacity: backgroundVideoReady ? 1 : 0,
                    transition: 'opacity 260ms ease',
                  }}
                />
              )}
            </div>
          )}
          <div style={{ position: 'absolute', inset: 0 }}>
            {doc.nodes.map((node) => {
              if (node.visible === false) return null;
              const base = nodeBaseStyle(node, doc);
              if (node.type === 'text') {
                return (
                  <div
                    key={node.id}
                    style={{
                      ...base,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent:
                        node.align === 'left' ? 'flex-start' : node.align === 'right' ? 'flex-end' : 'center',
                      textAlign: node.align,
                      color: node.color,
                      fontSize: scaled(node.fontSize, doc.width, fontWidth),
                      fontWeight: node.fontWeight,
                      fontStyle: node.italic ? 'italic' : 'normal',
                      textDecoration: decorationCss(node),
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {node.text}
                  </div>
                );
              }
              if (node.type === 'image' || node.type === 'svg') {
                return (
                  <img
                    key={node.id}
                    src={previewAssetUrl(node.url)}
                    alt=""
                    draggable={false}
                    style={{
                      ...base,
                      objectFit: 'fill',
                      borderRadius: node.type === 'image' ? node.radius : 0,
                      opacity: node.opacity,
                      pointerEvents: 'none',
                    }}
                  />
                );
              }
              if (node.type === 'rect') {
                return (
                  <div
                    key={node.id}
                    style={{
                      ...base,
                      background: node.fill,
                      borderRadius: node.radius,
                      opacity: node.opacity,
                      border: node.stroke && node.strokeWidth ? `${node.strokeWidth}px solid ${node.stroke}` : undefined,
                      boxSizing: 'border-box',
                    }}
                  />
                );
              }
              if (node.type === 'ellipse') {
                return (
                  <div
                    key={node.id}
                    style={{
                      ...base,
                      background: node.fill,
                      borderRadius: '50%',
                      opacity: node.opacity,
                      border: node.stroke && node.strokeWidth ? `${node.strokeWidth}px solid ${node.stroke}` : undefined,
                      boxSizing: 'border-box',
                    }}
                  />
                );
              }
              return (
                <div
                  key={node.id}
                  style={{ ...base, opacity: node.opacity }}
                  dangerouslySetInnerHTML={{ __html: node.html }}
                />
              );
            })}
          </div>
        </>
      ) : (
        <>
          {legacyImageUrl && (
            <img
              src={legacyImageUrl}
              alt=""
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            />
          )}
          {title && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: '45%',
                textAlign: 'center',
                fontSize: 32,
                fontWeight: 600,
              }}
            >
              {title}
            </div>
          )}
        </>
      )}
      <button type="button" style={skipStyle} onClick={onComplete}>
        {skipText}
      </button>
    </div>
  );
}

export default SplashPreview;
