<script>
  import { beraknaGransbelopp, beraknaBreakEven } from './lib/calculations.js';
  import { arsvarden, LONEAVDRAG_FACTOR, LONEBASERAT_PERCENTAGE, LONEBASERAT_CAP_FACTOR } from './lib/constants.js';
  import Header from './components/Header.svelte';
  import InputPanel from './components/InputPanel.svelte';
  import ResultsTable from './components/ResultsTable.svelte';
  import UtrymmeCard from './components/UtrymmeCard.svelte';
  import MobileResultBar from './components/MobileResultBar.svelte';
  import BreakEvenCard from './components/BreakEvenCard.svelte';
  import K10Card from './components/K10Card.svelte';
  import ExplainerSection from './components/ExplainerSection.svelte';
  import Footer from './components/Footer.svelte';
  import { DEFAULTS, readState, writeState } from './lib/urlState.js';
  import { SITE_URL } from './lib/contact.js';
  import { formatSEK } from './lib/formatters.js';

  // Sidan förrenderas till HTML vid bygget (scripts/prerender.js); då finns inget window
  const iBrowser = typeof window !== 'undefined';

  // Startvärden: från delad länk om sådan finns, annars standard
  const start = readState(iBrowser ? window.location.search : '');

  // Utdelningsåret som steg 1 och 2 räknar på; steg 3 gäller alltid deklarationsåret
  let ar = $state(start.ar);
  let varden = $derived(arsvarden(ar));

  let agarandel = $state(start.agarandel);
  let totalLonesumma = $state(start.totalLonesumma);
  let omkostnadsbeloppDirekt = $state(start.omkostnadsbeloppDirekt);
  let sparatUtrymme = $state(start.sparatUtrymme);
  let omkostnadsbeloppHolding = $state(start.omkostnadsbeloppHolding);
  // Holdingbolagets kostnader: årlig (bokföring, årsredovisning) och engångs (uppstart)
  let holdingKostnad = $state(start.holdingKostnad);
  let holdingStartKostnad = $state(start.holdingStartKostnad);
  // Valfritt: räkna på planerad årlig utdelning i stället för fullt uttag
  let planeradUtdelningAktiv = $state(start.planeradUtdelningAktiv);
  let planeradUtdelning = $state(start.planeradUtdelning);
  // Övriga fåmansbolag: array av { namn: string, andel: number (procent) }
  let ovrigaBolag = $state(start.ovrigaBolag);
  let ovrigaAgarandelar = $derived(ovrigaBolag.map(b => b.andel / 100));
  // Override: bestämmande inflytande utan kapitalandel >50%
  let dotterbolagOverride = $state(start.dotterbolagOverride);
  let arDotterbolag = $derived(agarandel > 50 || dotterbolagOverride);

  // Din eller en närståendes kontanta lön föregående år; sätter 50×-taket (57 kap. 16 § IL)
  let egenLon = $state(start.egenLon);

  // Beräkna minsta lön för att undvika 50×-taket
  // 50×-tak: lönebaseratCap = 50 × egenLon ≥ lönebaseratRaw
  // → egenLon ≥ lönebaseratRaw / 50
  let lonForFulltUtrymme = $derived(
    Math.ceil(
      Math.max(0, (agarandel / 100) * totalLonesumma - LONEAVDRAG_FACTOR * varden.ibb)
        * LONEBASERAT_PERCENTAGE / LONEBASERAT_CAP_FACTOR
    )
  );

  let direktResult = $derived(
    beraknaGransbelopp(agarandel / 100, totalLonesumma, egenLon, omkostnadsbeloppDirekt, varden, ovrigaAgarandelar)
  );

  // Holdingbolag: du äger 100% av holding, holding äger samma andel av opco
  // Om andel > 50%: löner från opco räknas in (proportionellt)
  let holdingLonesumma = $derived(
    arDotterbolag ? (agarandel / 100) * totalLonesumma : 0
  );
  let holdingEgenLon = $derived(
    arDotterbolag ? egenLon : 0
  );
  let holdingResult = $derived(
    beraknaGransbelopp(1.0, holdingLonesumma, holdingEgenLon, omkostnadsbeloppHolding, varden, ovrigaAgarandelar)
  );

  // Utdelningsutrymme vid direkt ägande: årets gränsbelopp plus sparat utrymme
  let utrymme = $derived(direktResult.gransbelopp + sparatUtrymme);

  // Tills användaren har ändrat något om sitt bolag är siffrorna bara ett exempel
  let exempel = $derived(
    ovrigaBolag.length === 0 &&
      Object.entries({ agarandel, totalLonesumma, egenLon, omkostnadsbeloppDirekt, sparatUtrymme })
        .every(([falt, varde]) => varde === DEFAULTS[falt])
  );

  // Resultatkolumnen; resultatraden på mobil döljs när den syns
  let resultatKolumn = $state();

  let breakEven = $derived(
    beraknaBreakEven(
      direktResult.gransbelopp,
      holdingResult.gransbelopp,
      holdingKostnad,
      holdingStartKostnad,
      planeradUtdelningAktiv ? planeradUtdelning : null,
      sparatUtrymme,
    )
  );

  // Delbar länk: hela scenariot i URL:en
  let shareUrl = $derived.by(() => {
    const query = writeState({
      ar,
      agarandel,
      totalLonesumma,
      egenLon,
      omkostnadsbeloppDirekt,
      sparatUtrymme,
      omkostnadsbeloppHolding,
      holdingKostnad,
      holdingStartKostnad,
      planeradUtdelningAktiv,
      planeradUtdelning,
      ovrigaBolag,
      dotterbolagOverride,
    });
    const { origin, pathname } = iBrowser ? window.location : new URL(SITE_URL);
    return `${origin}${pathname}${query ? `?${query}` : ''}`;
  });

  // Håll adressfältet i synk. Fördröjt, eftersom reglage uppdaterar många
  // gånger per sekund och webbläsare begränsar antalet replaceState-anrop.
  $effect(() => {
    const url = shareUrl;
    const timer = setTimeout(() => window.history.replaceState(null, '', url), 300);
    return () => clearTimeout(timer);
  });
</script>

<Header {varden} />

<main>
  <div class="app-layout">
    <div class="left-col">
      <InputPanel
        bind:ar
        {varden}
        bind:agarandel
        bind:totalLonesumma
        bind:egenLon
        bind:omkostnadsbeloppDirekt
        bind:sparatUtrymme
        bind:ovrigaBolag
        {exempel}
        {shareUrl}
      />
    </div>

    <div class="right-col" bind:this={resultatKolumn}>
      <UtrymmeCard {varden} {direktResult} {sparatUtrymme} {egenLon} {lonForFulltUtrymme} {utrymme} {exempel} />

      <section class="step-two" id="steg-2">
        <h2><span class="step">Steg 2</span> Skulle ett holdingbolag l&ouml;na sig?</h2>
        <p class="step-intro">
          Ett holdingbolag &auml;ger dina aktier &aring;t dig. Det kan ge dig ett st&ouml;rre
          gr&auml;nsbelopp varje &aring;r, men kostar pengar att ha.
        </p>
      </section>

      <BreakEvenCard
        {breakEven}
        {direktResult}
        {holdingResult}
        {sparatUtrymme}
        {shareUrl}
        {agarandel}
        bind:omkostnadsbeloppHolding
        bind:holdingKostnad
        bind:holdingStartKostnad
        bind:dotterbolagOverride
        bind:planeradUtdelningAktiv
        bind:planeradUtdelning
      />
      {#if sparatUtrymme > 0}
        <!-- 57 kap. 15 och 21 §§ samt 48 a kap. 2-10 §§ IL -->
        <div class="card sparat-info">
          <p>
            Ditt sparade utdelningsutrymme p&aring; {formatSEK(sparatUtrymme)} h&ouml;r till dina
            nuvarande aktier. S&aring; l&auml;nge det t&auml;cker utdelningen ger holdingbolaget ingen
            skattevinst, och det r&auml;knar vi med ovan. Vad som h&auml;nder med det sparade utrymmet
            beror p&aring; hur aktierna flyttas till holdingbolaget:
          </p>
          <ul>
            <li>
              <strong>S&auml;ljer du aktierna</strong> till holdingbolaget beskattas vinsten samma
              &aring;r. Den del som ryms i ditt gr&auml;nsbelopp, inklusive det sparade utrymmet,
              beskattas med 20&nbsp;%, och sparat utrymme som inte anv&auml;nds f&ouml;rsvinner.
            </li>
            <li>
              <strong>Byter du aktierna</strong> mot aktier i holdingbolaget (andelsbyte) blir det
              ingen skatt nu, och det sparade utrymmet f&ouml;ljer med till holdingaktierna.
            </li>
          </ul>
          <p>
            Vilket som passar dig beror p&aring; mer &auml;n utrymmet. Prata g&auml;rna med en
            r&aring;dgivare innan du best&auml;mmer dig.
          </p>
        </div>
      {/if}
      <ResultsTable {varden} {direktResult} {holdingResult} />
    </div>
  </div>

  <!-- Steg 3 ligger utanför panelens kolumn: K10:an bygger på faktiska värden, inte på det
       man prövar i panelen, så panelen ska inte följa med ner hit -->
  <K10Card
    bind:panelAr={ar}
    bind:agarandel
    bind:totalLonesumma
    bind:egenLon
    bind:sparatUtrymme
    bind:omkostnadsbelopp={omkostnadsbeloppDirekt}
    bind:ovrigaBolag
  />

  <ExplainerSection />
</main>

<Footer />

<MobileResultBar {exempel} {utrymme} {breakEven} target={resultatKolumn} />

<style>
  .app-layout {
    display: grid;
    grid-template-columns: 380px 1fr;
    gap: var(--spacing-lg);
    align-items: start;
  }

  .left-col {
    position: sticky;
    top: var(--spacing-lg);
    /* Panelen är högre än skärmen: scrolla inuti den i stället för att dölja nedre delen */
    max-height: calc(100vh - 2 * var(--spacing-lg));
    overflow-y: auto;
    border-radius: var(--border-radius);
  }

  .right-col {
    min-width: 0;
  }

  .step-two {
    margin: var(--spacing-2xl) 0 var(--spacing-md);
  }

  .step-two h2 {
    font-size: 1.15rem;
    font-weight: 600;
    color: var(--color-primary);
    margin-bottom: var(--spacing-xs);
  }

  .step-two .step {
    display: inline-block;
    background: var(--color-primary);
    color: #ffffff;
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 2px 8px;
    border-radius: 999px;
    margin-right: var(--spacing-xs);
    vertical-align: middle;
  }

  .step-intro {
    font-size: 0.9rem;
    color: var(--color-text-muted);
  }

  .sparat-info {
    font-size: 0.85rem;
    color: var(--color-text-muted);
  }

  .sparat-info ul {
    margin: var(--spacing-xs) 0;
    padding-left: var(--spacing-lg);
  }

  .sparat-info li + li {
    margin-top: var(--spacing-xs);
  }

  @media (max-width: 900px) {
    .app-layout {
      /* minmax(0, …) så att innehåll inte kan göra kolumnen bredare än skärmen */
      grid-template-columns: minmax(0, 1fr);
    }

    .left-col {
      position: static;
      max-height: none;
      overflow-y: visible;
    }
  }
</style>
