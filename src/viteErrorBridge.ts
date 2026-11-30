/**
 * Vite dev 错误桥：把 vite:error 转发到浏览器 console。
 * 原为 index.html 内联 module 脚本；Vite 6.4.2 下 html-proxy 注册失效导致
 * "No matching HTML proxy module found" 每次加载必现，故外置为独立模块。
 */
if (import.meta.hot?.on) {
  import.meta.hot.on('vite:error', (error) => {
    if (error.err) {
      console.error(
        [error.err.message, error.err.frame].filter(Boolean).join('\n'),
      )
    }
  })
}
