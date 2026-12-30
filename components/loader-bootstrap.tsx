/* Decides, before first paint, whether the loader shows: once per session, never with reduced
   motion. A blocking inline script, like ThemeBootstrap, so a return visit doesn't flash it.
   The timeout frees the page even if the app never hydrates. */
export function LoaderBootstrap() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `(function(){try{if(sessionStorage.getItem('loaded')||matchMedia('(prefers-reduced-motion: reduce)').matches)return}catch(r){return}var e=document.documentElement;e.classList.add('ld-play');setTimeout(function(){e.classList.remove('ld-play')},12000)})()`,
      }}
    />
  )
}
