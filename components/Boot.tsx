/*
 * The logo draws itself once when the site is first opened in a tab. It is plain CSS, so it can
 * never get stuck; the small script only skips it on later page loads. Tap to skip.
 */
const SKIP = `try{var d=document.documentElement;if(sessionStorage.getItem("fixit:booted"))d.classList.add("booted");else sessionStorage.setItem("fixit:booted","1");addEventListener("pointerdown",function(){d.classList.add("booted")},{once:true,capture:true})}catch(e){}`;

export default function Boot() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SKIP }} />
      <div aria-hidden className="boot">
        <svg viewBox="0 0 32 32" className="size-28" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path className="boot-shield" pathLength="1" d="M16 1.5L29 8v16L16 30.5 3 24V8z" stroke="#c9a646" strokeWidth="1.4" />
          <path className="boot-tick" pathLength="1" d="M10 16.5l4.5 4.5L23 11" stroke="#34d399" strokeWidth="2.8" />
        </svg>
        <span className="boot-name font-display">FIX<b>IT</b></span>
      </div>
    </>
  );
}
