export const DEMO_SITE_HTML = String.raw`<!doctype html>
<html lang="en" class="scroll-smooth">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Maple Ridge Hardware — Montpelier, Vermont</title>
<meta name="description" content="A third-generation hardware store on Main Street in Montpelier. Paint mixed while you wait, keys cut, screens repaired, propane filled, and advice that comes free.">
<script src="https://cdn.tailwindcss.com"></script>
<script>
  tailwind.config = {
    theme: {
      extend: {
        colors: {
          ink: "#14231C",
          pine: "#1C3A2E",
          cream: "#F7F2E7",
          paper: "#FCF9F2",
          clay: "#C2603A",
          brass: "#C9995A",
          sage: "#7E9B86"
        },
        fontFamily: {
          display: ["Fraunces", "Georgia", "serif"],
          sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
          mono: ["JetBrains Mono", "ui-monospace", "monospace"]
        }
      }
    }
  };
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&family=Inter:wght@300..700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<script src="https://unpkg.com/lucide@latest"></script>
<style>
  html { scroll-padding-top: 6rem; }
  body { -webkit-font-smoothing: antialiased; }
  .dot-field {
    background-image: radial-gradient(rgba(20,35,28,0.10) 1px, transparent 1px);
    background-size: 22px 22px;
    -webkit-mask-image: radial-gradient(ellipse 70% 65% at 70% 10%, #000 10%, transparent 72%);
    mask-image: radial-gradient(ellipse 70% 65% at 70% 10%, #000 10%, transparent 72%);
  }
  .marquee-track { display: flex; width: max-content; animation: marquee 38s linear infinite; }
  @keyframes marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
  .reveal { opacity: 0; transform: translateY(18px); transition: opacity .7s cubic-bezier(.22,1,.36,1), transform .7s cubic-bezier(.22,1,.36,1); }
  .reveal.is-visible { opacity: 1; transform: none; }
  .is-today { background: rgba(194,96,58,0.09); }
  header.is-scrolled { box-shadow: 0 12px 30px -24px rgba(20,35,28,0.6); }
  .stamp { transform: rotate(-7deg); }
  .map-grid {
    background-image: linear-gradient(rgba(20,35,28,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(20,35,28,0.07) 1px, transparent 1px);
    background-size: 34px 34px;
  }
  @media (prefers-reduced-motion: reduce) {
    .marquee-track { animation: none; }
    .reveal { opacity: 1; transform: none; transition: none; }
    html { scroll-behavior: auto; }
  }
</style>
</head>
<body class="bg-cream font-sans text-ink antialiased selection:bg-clay selection:text-cream">

<!-- announcement -->
<div class="bg-ink px-4 py-2.5 text-center text-cream/75">
  <p class="font-mono text-[10px] uppercase tracking-[0.22em] sm:text-[11px]">
    Montpelier, Vermont <span class="mx-2 text-clay">·</span> Open today <span class="mx-2 text-clay">·</span> 68 years on Main Street
  </p>
</div>

<!-- nav -->
<header id="site-header" class="sticky top-0 z-50 border-b border-ink/10 bg-cream/85 backdrop-blur-xl transition-shadow">
  <div class="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5 sm:px-8">
    <a href="#top" class="flex items-center gap-3">
      <span class="grid h-10 w-10 place-items-center rounded-xl bg-ink text-cream">
        <i data-lucide="hammer" class="h-[18px] w-[18px]"></i>
      </span>
      <span class="leading-none">
        <span class="block font-display text-[19px] font-semibold tracking-tight">Maple Ridge</span>
        <span class="mt-1 block font-mono text-[9px] uppercase tracking-[0.24em] text-ink/50">Hardware · Est. 1958</span>
      </span>
    </a>

    <nav class="hidden items-center gap-8 md:flex" aria-label="Primary">
      <a href="#services" class="text-sm text-ink/70 transition-colors hover:text-ink">What we do</a>
      <a href="#stock" class="text-sm text-ink/70 transition-colors hover:text-ink">What we stock</a>
      <a href="#story" class="text-sm text-ink/70 transition-colors hover:text-ink">Our story</a>
      <a href="#visit" class="text-sm text-ink/70 transition-colors hover:text-ink">Visit</a>
    </nav>

    <div class="flex items-center gap-2">
      <a href="#visit" class="hidden rounded-full bg-clay px-5 py-3 text-sm font-medium text-cream shadow-[0_10px_24px_-14px_rgba(194,96,58,0.9)] transition hover:bg-[#ad5330] md:inline-flex md:items-center md:gap-2">
        Plan a visit
        <i data-lucide="arrow-up-right" class="h-4 w-4"></i>
      </a>
      <button id="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu"
        class="grid h-11 w-11 place-items-center rounded-xl border border-ink/15 bg-paper text-ink transition hover:bg-white md:hidden">
        <i data-lucide="menu" class="h-5 w-5"></i>
      </button>
    </div>
  </div>

  <div id="mobile-menu" class="hidden border-t border-ink/10 bg-cream px-5 pb-6 pt-3 md:hidden">
    <nav class="flex flex-col" aria-label="Mobile">
      <a href="#services" class="border-b border-ink/10 py-4 text-base text-ink/80">What we do</a>
      <a href="#stock" class="border-b border-ink/10 py-4 text-base text-ink/80">What we stock</a>
      <a href="#story" class="border-b border-ink/10 py-4 text-base text-ink/80">Our story</a>
      <a href="#visit" class="border-b border-ink/10 py-4 text-base text-ink/80">Visit</a>
      <a href="#visit" class="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-clay px-5 py-4 text-sm font-medium text-cream">
        Plan a visit <i data-lucide="arrow-up-right" class="h-4 w-4"></i>
      </a>
    </nav>
  </div>
</header>

<main id="top">

  <!-- hero -->
  <section class="relative overflow-hidden">
    <div class="pointer-events-none absolute inset-0 dot-field"></div>
    <div class="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(201,153,90,0.28),transparent_65%)] blur-2xl"></div>
    <div class="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:py-24">

      <div class="reveal">
        <span class="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-paper px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink/65">
          <span class="h-1.5 w-1.5 rounded-full bg-sage"></span>
          Third generation · Family owned
        </span>

        <h1 class="mt-6 font-display font-normal leading-[0.98] tracking-[-0.02em]" style="font-size:clamp(2.7rem,6vw,4.5rem)">
          The hardware store<br class="hidden sm:block">
          that still knows<br class="hidden sm:block">
          <em class="italic text-clay">your name.</em>
        </h1>

        <p class="mt-6 max-w-lg text-[17px] leading-relaxed text-ink/65">
          Paint mixed while you wait. Keys cut in four minutes. Screens repaired on site. And someone behind the counter who has probably fixed one of these before.
        </p>

        <div class="mt-8 flex flex-wrap items-center gap-3">
          <a href="#visit" class="inline-flex items-center gap-2 rounded-full bg-clay px-6 py-4 text-[15px] font-medium text-cream shadow-[0_18px_40px_-20px_rgba(194,96,58,0.95)] transition hover:-translate-y-0.5 hover:bg-[#ad5330]">
            Plan your visit <i data-lucide="arrow-right" class="h-4 w-4"></i>
          </a>
          <a href="#services" class="inline-flex items-center gap-2 rounded-full border border-ink/20 px-6 py-4 text-[15px] font-medium text-ink/80 transition hover:border-ink/40 hover:bg-paper">
            See what we do
          </a>
        </div>

        <dl class="mt-10 flex flex-wrap gap-x-8 gap-y-4 border-t border-ink/10 pt-6">
          <div class="flex items-center gap-2.5">
            <i data-lucide="star" class="h-4 w-4 fill-brass text-brass"></i>
            <div>
              <dt class="font-mono text-[9px] uppercase tracking-[0.18em] text-ink/40">Public reviews</dt>
              <dd class="text-sm font-medium">4.8 average</dd>
            </div>
          </div>
          <div class="flex items-center gap-2.5">
            <i data-lucide="calendar-days" class="h-4 w-4 text-clay"></i>
            <div>
              <dt class="font-mono text-[9px] uppercase tracking-[0.18em] text-ink/40">Serving Vermont</dt>
              <dd class="text-sm font-medium">Since 1958</dd>
            </div>
          </div>
          <div class="flex items-center gap-2.5">
            <i data-lucide="truck" class="h-4 w-4 text-sage"></i>
            <div>
              <dt class="font-mono text-[9px] uppercase tracking-[0.18em] text-ink/40">Local delivery</dt>
              <dd class="text-sm font-medium">Washington County</dd>
            </div>
          </div>
        </dl>
      </div>

      <!-- counter bento -->
      <div class="relative reveal">
        <div class="stamp absolute -right-2 -top-8 z-10 grid h-24 w-24 place-items-center rounded-full border-2 border-clay/70 bg-cream text-center sm:-right-4 sm:h-28 sm:w-28">
          <div>
            <div class="font-mono text-[8px] uppercase tracking-[0.2em] text-clay/80">Since</div>
            <div class="font-display text-2xl font-semibold leading-none text-clay">1958</div>
            <div class="mt-1 font-mono text-[7px] uppercase tracking-[0.18em] text-clay/70">Main Street</div>
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div class="sm:col-span-2 rounded-3xl border border-ink/10 bg-paper p-7 shadow-[0_30px_60px_-45px_rgba(20,35,28,0.6)]">
            <div class="flex items-start justify-between gap-4">
              <div>
                <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-clay">The promise</p>
                <p class="mt-3 font-display text-[26px] leading-tight tracking-tight">If we don't stock it,<br>we'll track it down.</p>
              </div>
              <span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink text-cream">
                <i data-lucide="wrench" class="h-5 w-5"></i>
              </span>
            </div>
            <p class="mt-4 max-w-md text-sm leading-relaxed text-ink/60">
              We keep two other Vermont shops on speed dial. If the part exists in the state, we'll usually have it here by Tuesday.
            </p>
            <div class="mt-5 flex flex-wrap gap-2">
              <span class="rounded-full border border-ink/12 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-ink/55">Special orders</span>
              <span class="rounded-full border border-ink/12 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-ink/55">Contractor accounts</span>
              <span class="rounded-full border border-ink/12 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-ink/55">Free advice</span>
            </div>
          </div>

          <div class="rounded-3xl border border-ink/10 bg-ink p-6 text-cream">
            <i data-lucide="flame" class="h-5 w-5 text-brass"></i>
            <p class="mt-6 font-display text-xl leading-snug">Propane refills,<br>all day.</p>
            <p class="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-cream/45">Tanks · Grills · Heaters</p>
          </div>

          <div class="rounded-3xl border border-ink/10 bg-sage/25 p-6">
            <i data-lucide="grid-2x2" class="h-5 w-5 text-ink/70"></i>
            <p class="mt-6 font-display text-xl leading-snug">Screens & glass<br>repaired on site.</p>
            <p class="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/50">Often same day</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- marquee -->
  <div class="overflow-hidden border-y border-ink/10 bg-pine py-3.5 text-cream/75">
    <div class="marquee-track">
      <div class="flex shrink-0 items-center gap-8 pr-8 font-mono text-[10px] uppercase tracking-[0.22em]">
        <span>Paint mixed while you wait</span><span class="text-brass">✦</span>
        <span>Keys cut in four minutes</span><span class="text-brass">✦</span>
        <span>Screens repaired on site</span><span class="text-brass">✦</span>
        <span>Propane filled to the top</span><span class="text-brass">✦</span>
        <span>Delivery across Washington County</span><span class="text-brass">✦</span>
      </div>
      <div class="flex shrink-0 items-center gap-8 pr-8 font-mono text-[10px] uppercase tracking-[0.22em]" aria-hidden="true">
        <span>Paint mixed while you wait</span><span class="text-brass">✦</span>
        <span>Keys cut in four minutes</span><span class="text-brass">✦</span>
        <span>Screens repaired on site</span><span class="text-brass">✦</span>
        <span>Propane filled to the top</span><span class="text-brass">✦</span>
        <span>Delivery across Washington County</span><span class="text-brass">✦</span>
      </div>
    </div>
  </div>

  <!-- services -->
  <section id="services" class="border-b border-ink/10 bg-paper py-20 sm:py-24">
    <div class="mx-auto max-w-6xl px-5 sm:px-8">
      <div class="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div class="reveal">
          <p class="font-mono text-[10px] uppercase tracking-[0.26em] text-clay">Behind the counter</p>
          <h2 class="mt-4 max-w-xl font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">What we actually do,<br>all week long.</h2>
        </div>
        <p class="max-w-sm text-sm leading-relaxed text-ink/55 reveal">
          Six services we run ourselves, in the building, by people who have done them for decades. No appointments, no upsells.
        </p>
      </div>

      <div class="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article class="reveal group rounded-2xl border border-ink/10 bg-cream p-6 transition duration-300 hover:-translate-y-1 hover:border-clay/30 hover:shadow-[0_25px_45px_-35px_rgba(20,35,28,0.55)]">
          <div class="flex items-start justify-between">
            <span class="grid h-11 w-11 place-items-center rounded-xl bg-ink/[0.06] text-ink transition group-hover:bg-clay group-hover:text-cream">
              <i data-lucide="paintbrush" class="h-5 w-5"></i>
            </span>
            <span class="font-mono text-[10px] text-ink/25">01</span>
          </div>
          <h3 class="mt-5 font-display text-xl">Paint & color matching</h3>
          <p class="mt-2 text-sm leading-relaxed text-ink/60">Bring a chip, a shingle, or a story about the color. We'll match it and mix it while you browse.</p>
        </article>

        <article class="reveal group rounded-2xl border border-ink/10 bg-cream p-6 transition duration-300 hover:-translate-y-1 hover:border-clay/30 hover:shadow-[0_25px_45px_-35px_rgba(20,35,28,0.55)]">
          <div class="flex items-start justify-between">
            <span class="grid h-11 w-11 place-items-center rounded-xl bg-ink/[0.06] text-ink transition group-hover:bg-clay group-hover:text-cream">
              <i data-lucide="key-round" class="h-5 w-5"></i>
            </span>
            <span class="font-mono text-[10px] text-ink/25">02</span>
          </div>
          <h3 class="mt-5 font-display text-xl">Keys & locksmithing</h3>
          <p class="mt-2 text-sm leading-relaxed text-ink/60">House keys, deadbolts, padlocks, and the weird one from the shed. Cuts start at four minutes.</p>
        </article>

        <article class="reveal group rounded-2xl border border-ink/10 bg-cream p-6 transition duration-300 hover:-translate-y-1 hover:border-clay/30 hover:shadow-[0_25px_45px_-35px_rgba(20,35,28,0.55)]">
          <div class="flex items-start justify-between">
            <span class="grid h-11 w-11 place-items-center rounded-xl bg-ink/[0.06] text-ink transition group-hover:bg-clay group-hover:text-cream">
              <i data-lucide="panel-top" class="h-5 w-5"></i>
            </span>
            <span class="font-mono text-[10px] text-ink/25">03</span>
          </div>
          <h3 class="mt-5 font-display text-xl">Window & screen repair</h3>
          <p class="mt-2 text-sm leading-relaxed text-ink/60">Torn screens, cracked storm windows, loose glazing. Most repairs leave the same afternoon.</p>
        </article>

        <article class="reveal group rounded-2xl border border-ink/10 bg-cream p-6 transition duration-300 hover:-translate-y-1 hover:border-clay/30 hover:shadow-[0_25px_45px_-35px_rgba(20,35,28,0.55)]">
          <div class="flex items-start justify-between">
            <span class="grid h-11 w-11 place-items-center rounded-xl bg-ink/[0.06] text-ink transition group-hover:bg-clay group-hover:text-cream">
              <i data-lucide="flame" class="h-5 w-5"></i>
            </span>
            <span class="font-mono text-[10px] text-ink/25">04</span>
          </div>
          <h3 class="mt-5 font-display text-xl">Propane & grilling</h3>
          <p class="mt-2 text-sm leading-relaxed text-ink/60">Tank swaps and fills for grills, heaters, and camp stoves — plus the parts to keep them running.</p>
        </article>

        <article class="reveal group rounded-2xl border border-ink/10 bg-cream p-6 transition duration-300 hover:-translate-y-1 hover:border-clay/30 hover:shadow-[0_25px_45px_-35px_rgba(20,35,28,0.55)]">
          <div class="flex items-start justify-between">
            <span class="grid h-11 w-11 place-items-center rounded-xl bg-ink/[0.06] text-ink transition group-hover:bg-clay group-hover:text-cream">
              <i data-lucide="drill" class="h-5 w-5"></i>
            </span>
            <span class="font-mono text-[10px] text-ink/25">05</span>
          </div>
          <h3 class="mt-5 font-display text-xl">Tool rental</h3>
          <p class="mt-2 text-sm leading-relaxed text-ink/60">Sanders, tile saws, augers, and the one-time tools you'd rather not buy for a Saturday.</p>
        </article>

        <article class="reveal group rounded-2xl border border-ink/10 bg-cream p-6 transition duration-300 hover:-translate-y-1 hover:border-clay/30 hover:shadow-[0_25px_45px_-35px_rgba(20,35,28,0.55)]">
          <div class="flex items-start justify-between">
            <span class="grid h-11 w-11 place-items-center rounded-xl bg-ink/[0.06] text-ink transition group-hover:bg-clay group-hover:text-cream">
              <i data-lucide="truck" class="h-5 w-5"></i>
            </span>
            <span class="font-mono text-[10px] text-ink/25">06</span>
          </div>
          <h3 class="mt-5 font-display text-xl">Local delivery</h3>
          <p class="mt-2 text-sm leading-relaxed text-ink/60">Lumber, mulch, and bulky orders delivered around Montpelier and Washington County twice a week.</p>
        </article>
      </div>
    </div>
  </section>

  <!-- stock -->
  <section id="stock" class="relative overflow-hidden bg-pine py-20 text-cream sm:py-24">
    <div class="pointer-events-none absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(201,153,90,0.22),transparent_65%)] blur-2xl"></div>
    <div class="relative mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-[1.05fr_0.95fr]">
      <div class="reveal">
        <p class="font-mono text-[10px] uppercase tracking-[0.26em] text-brass">Twelve thousand square feet</p>
        <h2 class="mt-4 font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">Aisles worth<br>the trip.</h2>
        <p class="mt-4 max-w-md text-sm leading-relaxed text-cream/55">
          We're not a big box with a smaller box inside. We're a real hardware store with depth in the categories that actually break.
        </p>

        <div class="mt-9 divide-y divide-cream/10 border-y border-cream/10">
          <div class="flex items-center justify-between py-3.5">
            <span class="text-[15px]">Hardware & fasteners</span>
            <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-cream/35">Aisles 1–3</span>
          </div>
          <div class="flex items-center justify-between py-3.5">
            <span class="text-[15px]">Paint & finishes</span>
            <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-cream/35">Aisle 4</span>
          </div>
          <div class="flex items-center justify-between py-3.5">
            <span class="text-[15px]">Garden & seasonal</span>
            <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-cream/35">Aisle 5</span>
          </div>
          <div class="flex items-center justify-between py-3.5">
            <span class="text-[15px]">Plumbing & heating</span>
            <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-cream/35">Aisle 6</span>
          </div>
          <div class="flex items-center justify-between py-3.5">
            <span class="text-[15px]">Electrical & lighting</span>
            <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-cream/35">Aisle 7</span>
          </div>
          <div class="flex items-center justify-between py-3.5">
            <span class="text-[15px]">Housewares & canning</span>
            <span class="font-mono text-[10px] uppercase tracking-[0.16em] text-cream/35">Aisle 8</span>
          </div>
        </div>
      </div>

      <div class="reveal">
        <div class="rounded-3xl border border-cream/12 bg-cream/[0.04] p-7">
          <div class="flex items-center gap-2.5">
            <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-brass"></span>
            <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-cream/60">At the counter this week</p>
          </div>
          <ul class="mt-6 space-y-5">
            <li class="flex gap-4">
              <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream/10"><i data-lucide="snowflake" class="h-4 w-4 text-brass"></i></span>
              <div>
                <p class="text-[15px]">Storm prep shelf</p>
                <p class="mt-1 text-sm leading-relaxed text-cream/50">Batteries, lamps, tarps, and the good flashlights, restocked every Thursday.</p>
              </div>
            </li>
            <li class="flex gap-4">
              <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream/10"><i data-lucide="package" class="h-4 w-4 text-brass"></i></span>
              <div>
                <p class="text-[15px]">Canning jars are back</p>
                <p class="mt-1 text-sm leading-relaxed text-cream/50">Quart and pint cases, lids, funnels, and the pickle weights that sell out first.</p>
              </div>
            </li>
            <li class="flex gap-4">
              <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream/10"><i data-lucide="mountain-snow" class="h-4 w-4 text-brass"></i></span>
              <div>
                <p class="text-[15px]">Vermont-made cast iron</p>
                <p class="mt-1 text-sm leading-relaxed text-cream/50">A small run from a foundry up the road. Seasoned, boxed, and ready to gift.</p>
              </div>
            </li>
          </ul>
          <div class="mt-7 rounded-2xl border border-cream/10 bg-pine/60 p-4">
            <p class="font-display text-lg italic leading-snug text-cream/85">"Ask us. That's the whole business model."</p>
          </div>
        </div>

        <div class="mt-4 grid grid-cols-2 gap-4">
          <div class="rounded-2xl border border-cream/12 bg-cream/[0.04] p-5">
            <p class="font-display text-3xl text-brass">68</p>
            <p class="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-cream/45">Years on Main</p>
          </div>
          <div class="rounded-2xl border border-cream/12 bg-cream/[0.04] p-5">
            <p class="font-display text-3xl text-brass">4.8</p>
            <p class="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-cream/45">Public rating</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- reviews -->
  <section class="border-b border-ink/10 bg-cream py-20 sm:py-24">
    <div class="mx-auto max-w-6xl px-5 sm:px-8">
      <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div class="reveal">
          <p class="font-mono text-[10px] uppercase tracking-[0.26em] text-clay">From the neighborhood</p>
          <h2 class="mt-4 font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">The reviews we<br>didn't write.</h2>
        </div>
        <p class="font-mono text-[10px] uppercase tracking-[0.16em] text-ink/35">Sample review copy · demo data</p>
      </div>

      <div class="mt-11 grid gap-4 md:grid-cols-3">
        <figure class="reveal rounded-2xl border border-ink/10 bg-paper p-7">
          <div class="flex gap-1 text-brass" aria-label="5 out of 5 stars">
            <i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i>
          </div>
          <blockquote class="mt-5 font-display text-[19px] leading-snug text-ink/85">"I walked in with a broken screen and a bad attitude. Walked out with a fixed screen and a new favorite store."</blockquote>
          <figcaption class="mt-5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/40">Ellen R. · Montpelier</figcaption>
        </figure>

        <figure class="reveal rounded-2xl border border-ink/10 bg-paper p-7">
          <div class="flex gap-1 text-brass" aria-label="5 out of 5 stars">
            <i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i>
          </div>
          <blockquote class="mt-5 font-display text-[19px] leading-snug text-ink/85">"They didn't have the valve I needed, so Dave called two other shops and found it. That's the whole review."</blockquote>
          <figcaption class="mt-5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/40">Marcus T. · Barre</figcaption>
        </figure>

        <figure class="reveal rounded-2xl border border-ink/10 bg-paper p-7">
          <div class="flex gap-1 text-brass" aria-label="5 out of 5 stars">
            <i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i><i data-lucide="star" class="h-3.5 w-3.5 fill-brass"></i>
          </div>
          <blockquote class="mt-5 font-display text-[19px] leading-snug text-ink/85">"Third generation of my family buying paint here. The color matching is still better than the big box."</blockquote>
          <figcaption class="mt-5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/40">Priya S. · East Montpelier</figcaption>
        </figure>
      </div>
    </div>
  </section>

  <!-- story -->
  <section id="story" class="border-b border-ink/10 bg-paper py-20 sm:py-24">
    <div class="mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[0.92fr_1.08fr]">
      <div class="reveal relative">
        <div class="relative mx-auto aspect-square max-w-sm">
          <div class="absolute inset-0 rounded-full border border-ink/10"></div>
          <div class="absolute inset-8 rounded-full border border-dashed border-ink/15"></div>
          <div class="absolute inset-0 grid place-items-center">
            <div class="text-center">
              <p class="font-mono text-[10px] uppercase tracking-[0.3em] text-clay">Est. 1958</p>
              <p class="mt-2 font-display text-6xl leading-none">68</p>
              <p class="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink/40">Years of<br>Main Street</p>
            </div>
          </div>
          <span class="absolute -right-1 top-4 grid h-14 w-14 place-items-center rounded-2xl border border-ink/10 bg-cream shadow-sm"><i data-lucide="hammer" class="h-5 w-5 text-clay"></i></span>
          <span class="absolute -left-2 bottom-10 grid h-14 w-14 place-items-center rounded-2xl border border-ink/10 bg-cream shadow-sm"><i data-lucide="sprout" class="h-5 w-5 text-sage"></i></span>
          <span class="absolute bottom-0 right-8 grid h-14 w-14 place-items-center rounded-2xl border border-ink/10 bg-cream shadow-sm"><i data-lucide="key-round" class="h-5 w-5 text-brass"></i></span>
        </div>
      </div>

      <div class="reveal">
        <p class="font-mono text-[10px] uppercase tracking-[0.26em] text-clay">The short version</p>
        <h2 class="mt-4 font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">Same family.<br>Same counter.</h2>
        <div class="mt-6 space-y-4 text-[15px] leading-relaxed text-ink/65">
          <p>Grandpa opened the doors in 1958 with a key machine and a wall of nails. The nails are still in the same bins. The key machine has been replaced twice.</p>
          <p>We're the third generation behind the counter now, and the job hasn't changed much: know what's in the building, know how to fix the thing, and tell people the truth about which one they need.</p>
        </div>
        <dl class="mt-8 grid gap-3 sm:grid-cols-2">
          <div class="rounded-xl border border-ink/10 bg-cream p-4">
            <dt class="font-mono text-[9px] uppercase tracking-[0.16em] text-ink/40">What changed</dt>
            <dd class="mt-1.5 text-sm text-ink/75">Better paint, sharper inventory system, Sunday hours.</dd>
          </div>
          <div class="rounded-xl border border-ink/10 bg-cream p-4">
            <dt class="font-mono text-[9px] uppercase tracking-[0.16em] text-ink/40">What didn't</dt>
            <dd class="mt-1.5 text-sm text-ink/75">The advice. Still free, still usually right.</dd>
          </div>
        </dl>
      </div>
    </div>
  </section>

  <!-- visit -->
  <section id="visit" class="border-b border-ink/10 bg-cream py-20 sm:py-24">
    <div class="mx-auto max-w-6xl px-5 sm:px-8">
      <div class="reveal max-w-2xl">
        <p class="font-mono text-[10px] uppercase tracking-[0.26em] text-clay">Come by</p>
        <h2 class="mt-4 font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">Two blocks from<br>the State House.</h2>
        <p class="mt-4 text-[15px] leading-relaxed text-ink/60">Street parking out front, a loading zone for lumber out back, and coffee at the counter most mornings.</p>
      </div>

      <div class="mt-11 grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        <div class="reveal rounded-3xl border border-ink/10 bg-paper p-7">
          <div class="flex items-center justify-between">
            <h3 class="font-display text-2xl">Hours</h3>
            <span class="inline-flex items-center gap-1.5 rounded-full bg-sage/20 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ink/70">
              <span class="h-1.5 w-1.5 rounded-full bg-sage"></span> Walk-ins welcome
            </span>
          </div>
          <dl class="mt-5 divide-y divide-ink/10 border-y border-ink/10">
            <div class="flex items-center justify-between px-2 py-3" data-day="Mon"><dt class="text-sm text-ink/70">Monday – Friday</dt><dd class="font-mono text-[11px] text-ink/80">7:00 – 18:00</dd></div>
            <div class="flex items-center justify-between px-2 py-3" data-day="Tue"><dt class="text-sm text-ink/70">Monday – Friday</dt><dd class="font-mono text-[11px] text-ink/80">7:00 – 18:00</dd></div>
            <div class="flex items-center justify-between px-2 py-3" data-day="Sat"><dt class="text-sm text-ink/70">Saturday</dt><dd class="font-mono text-[11px] text-ink/80">8:00 – 17:00</dd></div>
            <div class="flex items-center justify-between px-2 py-3" data-day="Sun"><dt class="text-sm text-ink/70">Sunday</dt><dd class="font-mono text-[11px] text-ink/80">9:00 – 15:00</dd></div>
          </dl>
          <p class="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink/45">
            <i data-lucide="info" class="mt-0.5 h-3.5 w-3.5 shrink-0"></i>
            Closed Thanksgiving, Christmas, and the first mud season Monday in April. Sorry, tradition.
          </p>
        </div>

        <div class="reveal overflow-hidden rounded-3xl border border-ink/10 bg-paper">
          <div class="p-7">
            <h3 class="font-display text-2xl">Maple Ridge Hardware</h3>
            <p class="mt-2 text-sm text-ink/60">18 Main Street<br>Montpelier, Vermont 05602</p>
            <div class="mt-5 flex flex-wrap gap-2">
              <a href="https://www.google.com/maps/search/?api=1&query=18+Main+Street+Montpelier+VT" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-medium text-cream transition hover:bg-pine">
                Get directions <i data-lucide="navigation" class="h-4 w-4"></i>
              </a>
              <a href="#services" class="inline-flex items-center gap-2 rounded-full border border-ink/15 px-5 py-3 text-sm font-medium text-ink/75 transition hover:border-ink/35">
                What we offer
              </a>
            </div>
            <p class="mt-4 font-mono text-[9px] uppercase tracking-[0.16em] text-ink/35">Delivery runs Tuesday & Friday · Washington County</p>
          </div>
        </div>
      </div>
    </div>
    <!--NORTHSTAR_MAP-->
  </section>

  <!-- CTA -->
  <section class="relative overflow-hidden bg-ink py-20 text-cream sm:py-24">
    <div class="pointer-events-none absolute left-1/2 top-0 h-72 w-[640px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(194,96,58,0.28),transparent_60%)] blur-2xl"></div>
    <div class="relative mx-auto max-w-4xl px-5 text-center sm:px-8">
      <p class="font-mono text-[10px] uppercase tracking-[0.3em] text-brass">Main Street, Montpelier</p>
      <h2 class="mt-5 font-display text-4xl leading-[1.05] tracking-tight sm:text-6xl">Bring us the<br><em class="italic text-brass">broken thing.</em></h2>
      <p class="mx-auto mt-5 max-w-lg text-[15px] leading-relaxed text-cream/55">
        The hinge, the lamp, the mower, the mystery pipe under the sink. We'll look at it, tell you what it needs, and charge you for the part.
      </p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <a href="https://www.google.com/maps/search/?api=1&query=18+Main+Street+Montpelier+VT" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 rounded-full bg-cream px-6 py-4 text-sm font-medium text-ink transition hover:-translate-y-0.5 hover:bg-white">
          Get directions <i data-lucide="arrow-up-right" class="h-4 w-4"></i>
        </a>
        <a href="#services" class="inline-flex items-center gap-2 rounded-full border border-cream/25 px-6 py-4 text-sm font-medium text-cream/85 transition hover:bg-cream/10">
          Browse services
        </a>
      </div>
      <p class="mt-5 font-mono text-[9px] uppercase tracking-[0.2em] text-cream/35">Open seven days · Walk-ins welcome</p>
    </div>
  </section>
</main>

<footer class="bg-ink pb-10 pt-14 text-cream/60">
  <div class="mx-auto max-w-6xl px-5 sm:px-8">
    <div class="grid gap-10 border-b border-cream/10 pb-10 sm:grid-cols-2 lg:grid-cols-4">
      <div class="sm:col-span-2">
        <div class="flex items-center gap-3">
          <span class="grid h-10 w-10 place-items-center rounded-xl bg-cream/10 text-cream"><i data-lucide="hammer" class="h-[18px] w-[18px]"></i></span>
          <span>
            <span class="block font-display text-lg font-semibold text-cream">Maple Ridge</span>
            <span class="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.22em] text-cream/35">Hardware · Est. 1958</span>
          </span>
        </div>
        <p class="mt-5 max-w-xs text-sm leading-relaxed text-cream/45">A third-generation hardware store on Main Street. Paint, parts, propane, and the kind of advice that saves a Saturday.</p>
      </div>
      <div>
        <p class="font-mono text-[9px] uppercase tracking-[0.2em] text-cream/30">Explore</p>
        <ul class="mt-4 space-y-2.5 text-sm">
          <li><a href="#services" class="transition hover:text-cream">What we do</a></li>
          <li><a href="#stock" class="transition hover:text-cream">What we stock</a></li>
          <li><a href="#story" class="transition hover:text-cream">Our story</a></li>
          <li><a href="#visit" class="transition hover:text-cream">Hours & directions</a></li>
        </ul>
      </div>
      <div>
        <p class="font-mono text-[9px] uppercase tracking-[0.2em] text-cream/30">Find us</p>
        <ul class="mt-4 space-y-2.5 text-sm">
          <li>18 Main Street</li>
          <li>Montpelier, Vermont</li>
          <li class="font-mono text-[10px] text-cream/35">Mon–Fri 7–6 · Sat 8–5 · Sun 9–3</li>
          <li><a href="https://www.google.com/maps/search/?api=1&query=18+Main+Street+Montpelier+VT" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-cream/80 transition hover:text-cream">Directions <i data-lucide="arrow-up-right" class="h-3 w-3"></i></a></li>
        </ul>
      </div>
    </div>
    <div class="flex flex-col items-start justify-between gap-3 pt-6 font-mono text-[9px] uppercase tracking-[0.16em] text-cream/30 sm:flex-row sm:items-center">
      <p>© <span id="year">2026</span> Maple Ridge Hardware · Montpelier, Vermont</p>
      <p>Built with care · Sample replacement site</p>
    </div>
  </div>
</footer>

<script>
  if (window.lucide) { lucide.createIcons(); }

  var header = document.getElementById("site-header");
  window.addEventListener("scroll", function () {
    if (window.scrollY > 12) header.classList.add("is-scrolled");
    else header.classList.remove("is-scrolled");
  }, { passive: true });

  var toggle = document.getElementById("menu-toggle");
  var menu = document.getElementById("mobile-menu");
  toggle.addEventListener("click", function () {
    var open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    menu.classList.toggle("hidden", open);
  });
  menu.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      toggle.setAttribute("aria-expanded", "false");
      menu.classList.add("hidden");
    });
  });

  document.getElementById("year").textContent = String(new Date().getFullYear());

  var days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var today = days[new Date().getDay()];
  document.querySelectorAll("[data-day]").forEach(function (row) {
    if (row.getAttribute("data-day") === today) row.classList.add("is-today");
  });

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    document.querySelectorAll(".reveal").forEach(function (el) { observer.observe(el); });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("is-visible"); });
  }
</script>
</body>
</html>`;
