// Small line icons and the landscape are drawn locally so the file also works offline.
window.ART = (() => {
  const strokes = {
    home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    bookmark:'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1ZM9.5 8l5 5m0-5-5 5',
    stack:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
    folder:'M2 7V5q0-1 1-1h6l2 3h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V7Zm0 3h20',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM10 2h4m-2 4V2m6 6 2-2m-8 8 3-4',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
    moon:'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    settings:'M10 2h4l.6 2.6 2.1 1.2 2.6-.7 2 3.5-1.9 2v2.8l1.9 2-2 3.4-2.6-.7-2.1 1.2L14 22h-4l-.6-2.7-2.1-1.2-2.6.7-2-3.4 1.9-2v-2.8l-1.9-2 2-3.5 2.6.7 2.1-1.2ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
    mount:'M2 20 11 4l5 9 2-3 5 10ZM7 12l3 1 2-2 3 1',
    leaf:'M12 21v-6C12 8 15 4 22 4q0 10-10 10M12 17Q3 17 2 8q9 0 10 9',
    arrow:'M4 12h16m-7-7 7 7-7 7',diag:'M6 18 18 6M6 6h12v12',left:'M20 12H4m7-7-7 7 7 7',
    next:'m9 5 7 7-7 7',down:'m5 9 7 7 7-7',up:'M12 20V4m-7 7 7-7 7 7',close:'m6 6 12 12M6 18 18 6',
    flag:'M5 22V4c5-5 9 4 15-1v11c-6 5-10-4-15 1',check:'m4 12 5 5L20 6',
    swap:'M4 8h16l-4-4M20 16H4l4 4',plus:'M5 12h14M12 5v14',
    calendar:'M6 5H4q-1 0-1 2v12q0 2 2 2h14q2 0 2-2V7q0-2-2-2H6ZM3 10h18M8 3v4m8-4v4M7 14h2m3 0h2m-7 3h2',
    sliders:'M3 7h8m5 0h5M3 17h3m5 0h10M16 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM11 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
    grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',list:'M3 6h1m-1 6h1m-1 6h1M8 6h13M8 12h13M8 18h13',
    pen:'m4 16 13-13 4 4-13 13-5 1ZM14 6l4 4M13 20h8',
    file:'M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6m-6 4h6',
    rotate:'M4 10a8 8 0 1 1 1 7m-1-7V4m0 6h6',save:'m6 11 6 6 6-6M12 3v14M4 17v4h16v-4',
    print:'M6 9V3h12v6M6 17H2V9h20v8h-4M6 14h12v7H6ZM18 12h1',
    lab:'M8 3h8m-6 0v7l-7 10q0 1 2 1h14q2 0 2-1l-7-10V3M7 15h10',
    play:'M6 4v16l13-8Z',info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.5',
  };
  const icon = (id,size=18) => `<svg width="${size}" height="${size}" class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${strokes[id]}"/></svg>`;
  // Alpine print. Reuse the tree silhouette, varying size and offset along each ridge.
  function grove(x, y, count, dx, h, slope, color) {
    return `<g fill="${color}">${Array.from({length:count},(_,i)=>{
      const scale=h*(.45+.55*Math.sin(i*13+4)**2);
      return `<use href="#fir" transform="translate(${x+dx*i} ${y+slope*i+Math.sin(2*i)*3}) scale(${scale})"/>`;
    }).join('')}</g>`;
  }
  const scene = `<svg class="landscape" aria-hidden="true" viewBox="0 0 540 260" preserveAspectRatio="xMaxYMid slice">
    <defs>
      <linearGradient id="sky" x1=".1" x2=".96" y1=".2" y2=".55"><stop stop-color="#11594e"/><stop offset=".46" stop-color="#398070"/><stop offset="1" stop-color="#96c8a6"/></linearGradient>
      <linearGradient id="haze"><stop stop-color="#11594e"/><stop offset="1" stop-color="#11594e" stop-opacity="0"/></linearGradient>
      <linearGradient id="ridge" x2=".6" y2=".9"><stop stop-color="#81bca2"/><stop offset="1" stop-color="#286859"/></linearGradient>
      <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#ffe59a"/><stop offset="1" stop-color="#ffbc58"/></linearGradient>
      <path id="fir" d="m0-62 6 21-3-2 7 16-5-2 8 16-6-3 9 14L2-5V2h-4v-7l-14 3 9-14-6 3 8-16-5 2 7-16-3 2Z"/>
      <pattern id="grain" width="119" height="113" patternUnits="userSpaceOnUse">${Array.from({length:350},(_,i)=>`<circle cx="${(i*71.2)%119}" cy="${(i*i*5.7)%113}" r=".65" fill="white"/>`).join('')}</pattern>
    </defs>
    <path fill="url(#sky)" d="M0 0h540v260H0z"/>
    <circle cx="298" cy="98" r="58" fill="url(#sun)"/>
    <g fill="none" stroke="#ffe2a3" opacity=".27"><circle cx="298" cy="98" r="67"/><circle cx="298" cy="98" r="80"/></g>
    <g fill="#e1f2d3" opacity=".68">
      <path d="M91 92h169q-12-5-24-5c-5-6-10-8-16-7q-21-23-44 2-19-7-25 5Z"/>
      <path d="M411 68h145V45q-10-4-19 1-18-10-31 8-13-2-21 7-13-5-27 3Z"/>
      <path d="M216 107h90l-17-3h-48Zm182-30h71l-24-2Z"/>
    </g>
    <g fill="none" stroke="#124d42" stroke-width="2" stroke-linecap="round"><path d="M211 46q7-1 11 6 1-6 10-9M247 34q5 0 7 4 2-5 8-6M187 59q4-1 7 3 2-5 7-5"/></g>
    <path fill="#96c5a7" d="m107 164 52-31 18 3 31-20 11 5 16-7 40 20 46-25 35 8 37-18 23 5 47-19 19 4 30-23 33 5v191H104Z"/>
    <path fill="#66a88e" d="m77 156 69-5 44-17 33 12 40-25 13-1 14-12 42 31 72-21 32-12 26 8 65-24 21 8v168H77Z"/>
    <path fill="#337d6d" d="m560 97-57 18-41 19-36 7-43 41 177 32Z"/>
    <path fill="none" stroke="#233e36" stroke-width="2.7" d="M380 69V19"/>
    <path fill="#ffd25f" d="M381 20c16-6 25 8 48 4l-9 9 8 8c-21 4-30-11-47-5Z"/>
    <circle cx="380" cy="19" r="2.5" fill="#ffeb9b"/>
    <path fill="url(#ridge)" d="m97 209 96-43 30-7 36-28 16-2 38-28 16-5 14-15 14-4 23-17 26 32 27 18 28 31 21 7 68 42v83H94Z"/>
    <path fill="#1f6055" d="m380 60 26 32 27 18 28 31 21 7 64 40-1 52-135-63-43-12 26-37-18-16 13-6-8-13 6-13Z"/>
    <path fill="#b7d6b3" d="m380 60-23 17-14 4-14 15-16 5-38 28 24-11 23-12-9 16 33-23 11-11 12-8-5 12Z"/>
    <path fill="#f4f1d5" d="m380 60-12 19-17 14 4-8-18 8 6-12 14-4 14-11Zm0 0 26 32 12 9-22-9-10-12Z"/>
    <path fill="#428a72" d="m435 135-32-29 10 4 43 40-16-6 7 12-28-25Z"/>
    <path fill="#276c5c" d="m103 215 95-45 62-16 44-22 44-41-29 41-62 36-44 27Z"/>
    <path fill="#47866a" d="M176 267q57-66 146-106l64-39 53 40 27 24 79 50v34Z"/>
    <path fill="#256a55" d="M121 268q145-69 227-85l49-31 67 34 76 39v45Z"/>
    <path fill="#f5d98b" d="M377 69q-11 18-7 24c14 14-35 26-31 34 3 8 65 5 50 21-17 15-84 20-83 30 1 8 78 7 82 24 7 24-85 39-97 62h-56c31-37 138-41 135-59-2-13-81-12-78-27 4-17 87-24 92-34 4-7-52-7-50-17 3-12 44-20 34-33-5-5 0-15 9-25Z"/>
    <path fill="#185245" d="M0 131q73-22 153 26t150 51l36 13-140 45H0Z"/>
    ${grove(70,146,19,10,.63,3.6,'#185245')}
    <path fill="#104739" d="M540 137q-67 23-118 67l-115 63h233Z"/>
    ${grove(405,221,18,8,1,-4.4,'#104739')}
    <path fill="#0c4037" d="m0 163 104 15 105 35 105 24-55 29H0Z"/>
    ${grove(116,187,16,10,1.06,3.6,'#0c4037')}
    <path fill="#0a3d34" d="M540 188q-41 7-88 40l-103 37h191Z"/>
    ${grove(444,238,10,11,1.39,-4.2,'#0a3d34')}
    <path fill="url(#grain)" opacity=".09" d="M0 0h540v260H0z"/>
    <path fill="url(#haze)" d="M0 0h214v260H0z"/>
  </svg>`;
  return { icon, scene };
})();
