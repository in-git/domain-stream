import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, MessageCircle, QrCode, RefreshCw, UserRound, X } from 'lucide-react';
import { authApi, type CaptchaResult } from '../../lib/snowyAuth';
import { navigate } from '../../lib/router';
import qqIcon from '../../assets/images/authSource/qq.png';

interface LoginViewProps {
  onSuccess: (token: string) => void;
  onClose: () => void;
}

type LoginMode = 'wechat' | 'password';

const fieldClass =
  'w-full h-11 sm:h-14 rounded-app bg-app-card border border-app-border shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none focus:border-app-primary focus:outline-none focus:ring-4 focus:ring-app-primary/12 text-[14px] sm:text-[15px] text-app-text placeholder:text-app-muted transition-all';
const labelClass = 'block text-[12px] sm:text-[13px] font-medium text-app-muted mb-1 sm:mb-2';
const primaryButtonClass =
  'w-full h-10 sm:h-14 rounded-app bg-app-primary dark:bg-[#0A84FF] text-white text-[14px] sm:text-[15px] font-medium flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-60 transition-all';
const secondaryButtonClass =
  'w-full h-10 sm:h-14 rounded-app border border-black/[0.08] dark:border-white/[0.12] bg-app-card flex items-center justify-center gap-2 text-[14px] sm:text-[15px] font-medium text-app-text hover:bg-app-surface dark:hover:bg-[#2C2C2E] disabled:opacity-50 transition-colors';

/** 当前页面上层展示的登录弹窗 */
export function LoginView({ onSuccess, onClose }: LoginViewProps) {
  const [mode, setMode] = useState<LoginMode>('wechat');
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [thirdLoading, setThirdLoading] = useState('');
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [captchaOpen, setCaptchaOpen] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaResult | null>(null);
  const [validCode, setValidCode] = useState('');

  const loadCaptcha = () => {
    authApi
      .getPicCaptcha()
      .then(setCaptcha)
      .catch(() => setCaptcha(null));
  };

  useEffect(() => {
    authApi
      .thirdAllowFlags()
      .then(setFlags)
      .catch(() => {
        // 配置读取失败时默认展示微信 / QQ 入口，由后端在 render 时给出明确错误
      });
    authApi
      .sysBaseConfig()
      .then((config) => {
        if (config.SNOWY_SYS_DEFAULT_CAPTCHA_OPEN_FLAG_FOR_C === 'true') {
          setCaptchaOpen(true);
          loadCaptcha();
        }
      })
      .catch(() => {
        // 配置不可读时按默认关闭验证码处理
      });
  }, []);

  // 弹窗打开时锁定背景滚动，并支持 Esc / 点击遮罩关闭
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const switchMode = (next: LoginMode) => {
    setError('');
    setMode(next);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!account.trim()) {
      setError('请输入账号');
      return;
    }
    if (!password) {
      setError('请输入密码');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const token = await authApi.login(
        account.trim(),
        password,
        validCode.trim(),
        captcha?.validCodeReqNo || ''
      );
      onSuccess(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请稍后重试');
      if (captchaOpen) {
        loadCaptcha();
        setValidCode('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleThirdLogin = async (platform: 'QQ' | 'WECHAT') => {
    setError('');
    setThirdLoading(platform);
    try {
      const result = await authApi.thirdRender(platform);
      if (!result?.authorizeUrl) throw new Error('未获取到授权地址');
      // 跳转微信 / QQ 官方授权页，由官方页面展示二维码，扫码确认后回调本站
      window.location.href = result.authorizeUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : '第三方登录暂不可用');
      setThirdLoading('');
    }
  };

  const showQq = flags.SNOWY_THIRD_QQ_ALLOW_LOGIN_FLAG !== false;
  const showWechat = flags.SNOWY_THIRD_WECHAT_ALLOW_LOGIN_FLAG !== false;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[80] flex items-stretch justify-center bg-black/55 backdrop-blur-md sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-modal-title"
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="no-scrollbar relative h-[100dvh] max-h-[100dvh] w-full max-w-[460px] overflow-y-auto rounded-none border border-app-border bg-app-card px-4 pb-16 pt-4 shadow-[0_32px_100px_rgba(0,0,0,0.35)] dark:border-app-border dark:bg-[#111318] sm:h-auto sm:max-h-[calc(100dvh-3rem)] sm:rounded-app sm:px-9 sm:pb-20 sm:pt-9"
      >
        <div className="relative mb-4 sm:mb-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭登录弹窗"
            className="absolute right-0 top-0 flex h-8 w-8 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-black/[0.05] hover:text-app-text dark:hover:bg-white/[0.08] dark:hover:text-white sm:h-9 sm:w-9"
          >
            <X className="h-5 w-5" />
          </button>
          <h2
            id="login-modal-title"
            className="pt-8 text-center text-[20px] font-semibold tracking-tight text-app-text sm:pt-0 sm:text-left sm:text-[24px]"
          >
            {mode === 'wechat' ? '微信扫码登录' : '账号密码登录'}
          </h2>
        </div>

        {mode === 'wechat' ? (
          <div className="flex flex-col space-y-3 sm:space-y-4">
            <div className="py-1 text-center space-y-3 sm:space-y-4">
              <div className="relative mx-auto h-32 w-32 sm:h-40 sm:w-40">
                <div className="absolute inset-0 rounded-app border-2 border-dashed border-[#07C160]/35" />
                <div className="absolute inset-3 flex items-center justify-center rounded-app bg-[#07C160]/10 sm:inset-4">
                  <MessageCircle className="h-16 w-16 text-[#07C160] sm:h-20 sm:w-20" strokeWidth={1.4} />
                </div>
                <span className="absolute -right-1 -top-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#07C160] text-white shadow-lg sm:h-9 sm:w-9">
                  <QrCode className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
              </div>
              <div className="space-y-1.5">
                <p className="text-[15px] font-semibold text-app-text sm:text-[16px]">
                  微信扫码登录 / 注册
                </p>
              </div>
            </div>

            {showWechat ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.99 }}
                onClick={() => void handleThirdLogin('WECHAT')}
                disabled={!!thirdLoading}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-app bg-[#07C160] text-[14px] font-medium text-white hover:brightness-110 disabled:opacity-60 transition-all sm:h-14 sm:text-[15px]"
              >
                {thirdLoading === 'WECHAT' ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <QrCode className="h-5 w-5" />
                )}
                {thirdLoading === 'WECHAT' ? '正在跳转微信授权...' : '微信扫码登录 / 注册'}
              </motion.button>
            ) : (
              <div className="rounded-app bg-app-surface dark:bg-[#242426] px-3 py-2.5 text-center text-[12px] text-app-muted sm:px-4 sm:py-3.5 sm:text-[13px]">
                微信登录暂未开通，请使用账号密码登录
              </div>
            )}

            <div className="w-full space-y-2 pt-1 sm:space-y-3">
              {showQq && (
                <button type="button" onClick={() => void handleThirdLogin('QQ')} disabled={!!thirdLoading} className={secondaryButtonClass}>
                  <img src={qqIcon} alt="" className="h-5 w-5" />
                  QQ 快捷登录
                </button>
              )}
              <button type="button" onClick={() => switchMode('password')} className={secondaryButtonClass}>
                <UserRound className="h-5 w-5" />
                使用账号密码登录
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              <div>
                <label htmlFor="login-account" className={labelClass}>
                  账号
                </label>
                <div className="relative">
                  <UserRound className="w-5 h-5 text-app-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-account"
                    type="text"
                    autoComplete="username"
                    autoFocus
                    value={account}
                    onChange={(event) => setAccount(event.target.value)}
                    placeholder="请输入账号"
                    className={`${fieldClass} pl-12 pr-5`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className={labelClass}>
                  密码
                </label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-app-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="请输入密码"
                    className={`${fieldClass} pl-12 pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? '隐藏密码' : '显示密码'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-app text-app-muted hover:text-app-text dark:hover:text-white sm:right-2.5 sm:w-9 sm:h-9"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {captchaOpen && captcha?.validCodeBase64 && (
                <div>
                  <label htmlFor="login-captcha" className={labelClass}>
                    验证码
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="login-captcha"
                      type="text"
                      value={validCode}
                      onChange={(event) => setValidCode(event.target.value)}
                      placeholder="请输入图中字符"
                      className={`${fieldClass} flex-1 px-4`}
                    />
                    <button
                      type="button"
                      onClick={loadCaptcha}
                      title="点击刷新验证码"
                      className="h-11 sm:h-14 shrink-0 rounded-app overflow-hidden border border-app-border dark:border-white/[0.1] bg-app-card flex items-center justify-center hover:opacity-80 transition-opacity"
                    >
                      <img src={captcha.validCodeBase64} alt="图形验证码" className="h-full w-auto object-contain" />
                    </button>
                    <button
                      type="button"
                      onClick={loadCaptcha}
                      aria-label="刷新验证码"
                      className="w-11 h-11 sm:w-14 sm:h-14 shrink-0 rounded-app border border-app-border dark:border-white/[0.1] flex items-center justify-center text-app-muted hover:text-app-text dark:hover:text-white"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              <motion.button
                type="submit"
                whileTap={{ scale: 0.99 }}
                disabled={submitting}
                className={primaryButtonClass}
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                {submitting ? '正在登录...' : '登录'}
                {!submitting && <ArrowRight className="w-5 h-5" />}
              </motion.button>
            </form>

            <button type="button" onClick={() => switchMode('wechat')} className={secondaryButtonClass}>
              <MessageCircle className="h-5 w-5 text-[#07C160]" />
              返回
            </button>
          </div>
        )}

        <AnimatePresence>
          {error && (
            <motion.div
              key={error}
              role="alert"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="mt-3 rounded-app bg-[#FF3B30]/10 px-3 py-2 text-center text-[12px] font-medium text-[#D70015] dark:bg-[#FF3B30]/15 dark:text-[#FF453A] sm:mt-4 sm:px-4 sm:py-3 sm:text-[13px]"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="absolute bottom-0 left-0 right-0 border-t border-app-border bg-app-card px-4 pb-4 pt-3 text-center text-[12px] text-app-muted dark:border-app-border dark:bg-[#111318] dark:text-app-muted sm:px-9 sm:pb-6 sm:pt-4 sm:text-[13px]">
          还没有账号？{' '}
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="font-semibold text-app-primary hover:underline"
          >
            立即注册
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
