<script>
  import { formatSEK } from '../lib/formatters.js';
  import { mailtoLink } from '../lib/contact.js';
  import HoldingInputs from './HoldingInputs.svelte';
  import { handleBlur, handleFocus, handleKeydown } from '../lib/numberInput.js';

  let {
    breakEven,
    direktResult,
    holdingResult,
    sparatUtrymme,
    shareUrl,
    agarandel,
    omkostnadsbeloppHolding = $bindable(),
    holdingKostnad = $bindable(),
    holdingStartKostnad = $bindable(),
    dotterbolagOverride = $bindable(),
    planeradUtdelningAktiv = $bindable(),
    planeradUtdelning = $bindable(),
  } = $props();

  let holdingGerMer = $derived(holdingResult.gransbelopp > direktResult.gransbelopp);
  let uttagText = $derived(
    breakEven.planerad
      ? `vid ${formatSEK(breakEven.uttag)} i utdelning`
      : `vid ${formatSEK(breakEven.uttag)} i utdelning (hela holdingbolagets gränsbelopp)`
  );

  // Sparat utrymme skjuter upp skattevinsten; då visas första året och vad som gäller sedan
  let ar1 = $derived(breakEven.forstaAret);
  let sparatPaverkar = $derived(ar1.besparing < breakEven.besparing);

  // Tar det mer än fem år att tjäna in uppstartskostnaden är ett rent "Ja" missvisande
  let knappt = $derived(ar1.lonsamt && !sparatPaverkar && breakEven.aterbetalningManader > 60);

  // Direkt ägande vinner bara på lönebaserat utrymme eller ränta på omkostnadsbelopp, eftersom
  // holdingbolaget alltid får minst lika stort grundbelopp
  let direktSkal = $derived(
    direktResult.gransbelopp - holdingResult.gransbelopp < 1
      ? 'Holdingbolaget ger samma gränsbelopp som direkt ägande, så skatten blir inte lägre.'
      : direktResult.lonebaseratUtrymme > holdingResult.lonebaseratUtrymme
        ? 'Holdingbolaget får inte räkna med bolagets löner när det äger högst 50 % utan bestämmande inflytande. Har det bestämmande inflytande, t.ex. via röstmajoritet eller avtal, kryssar du i det nedan.'
        : 'Ditt omkostnadsbelopp vid direkt ägande ger mer utrymme än holdingbolagets.'
  );

  let mejl = $derived(
    mailtoLink(
      'Hjälp med holdingbolag',
      `Hej!\n\nEnligt K10-kalkylatorn skulle ett holdingbolag ge mig ca ${formatSEK(ar1.netto)} netto ${sparatPaverkar ? 'första året' : 'per år'} ${uttagText}. Jag vill gärna ha hjälp att sätta upp det.\n\nMitt scenario: ${shareUrl}\n\n`
    )
  );
</script>

<div class="card breakeven-card" id="holdingbolag" class:lonsamt={ar1.lonsamt}>
  <p class="svar">
    {#if sparatPaverkar && breakEven.lonsamt && !ar1.lonsamt}
      Nej, inte {breakEven.arMedSparat > 1 ? `de närmaste ${breakEven.arMedSparat} åren` : 'det närmaste året'}
    {:else if knappt}
      Ja, men knappt
    {:else if ar1.lonsamt}
      Ja
    {:else if breakEven.breakEvenUttag !== null}
      Nej, inte med din planerade utdelning
    {:else}
      Nej
    {/if}
  </p>

  <p class="verdict">
    {#if sparatPaverkar && breakEven.lonsamt && !ar1.lonsamt}
      Ditt sparade utrymme t&auml;cker utdelningen &auml;nd&aring;. N&auml;r det &auml;r f&ouml;rbrukat ger holdingbolaget
      +{formatSEK(breakEven.netto)} netto per &aring;r.
    {:else if sparatPaverkar && breakEven.lonsamt}
      Det sparade utrymmet minskar vinsten f&ouml;rsta &aring;ret. D&auml;refter ger holdingbolaget
      +{formatSEK(breakEven.netto)} netto per &aring;r.
    {:else if breakEven.lonsamt}
      Holdingbolaget l&ouml;nar sig n&auml;r du delar ut mer &auml;n {formatSEK(breakEven.breakEvenUttag)} per &aring;r.
    {:else if breakEven.breakEvenUttag !== null}
      Holdingbolaget l&ouml;nar sig f&ouml;rst vid utdelning &ouml;ver
      {formatSEK(breakEven.breakEvenUttag)} per &aring;r{sparatUtrymme > 0 ? ', och först när ditt sparade utrymme är förbrukat' : ''}.
    {:else if holdingGerMer}
      Skattebesparingen t&auml;cker inte holdingbolagets kostnad.
    {:else}
      Holdingbolaget ger inget extra utdelningsutrymme.
    {/if}
  </p>

  <div class="hero">
    <span class="hero-amount" class:positive={ar1.lonsamt} class:negative={!ar1.lonsamt}>
      {ar1.netto >= 0 ? '+' : '−'}{formatSEK(Math.abs(ar1.netto))}
    </span>
    <span class="hero-label">netto {sparatPaverkar ? 'första året' : 'per år'} {uttagText}</span>
  </div>

  <div class="plan">
    <label class="plan-toggle">
      <input type="checkbox" bind:checked={planeradUtdelningAktiv} />
      <span>R&auml;kna p&aring; min planerade utdelning</span>
    </label>
    {#if planeradUtdelningAktiv}
      <div class="plan-header">
        <label for="planerad-utdelning">Planerad utdelning per &aring;r</label>
        <input
          class="input-number"
          type="text"
          inputmode="numeric"
          aria-label="Planerad utdelning per år"
          value={formatSEK(planeradUtdelning)}
          onfocus={handleFocus}
          onblur={(e) => handleBlur(e, 0, Infinity, (v) => planeradUtdelning = v, formatSEK)}
          onkeydown={handleKeydown}
        />
      </div>
      <input
        id="planerad-utdelning"
        type="range"
        min="0"
        max="2000000"
        step="10000"
        value={Math.min(planeradUtdelning, 2000000)}
        oninput={(e) => planeradUtdelning = Number(e.target.value)}
      />
      <div class="range-labels">
        <span>0 kr</span>
        <span>1 Mkr</span>
        <span>2 Mkr</span>
      </div>
    {/if}
  </div>

  <dl class="ledger">
    <div class="row">
      <dt>&Aring;rets gr&auml;nsbelopp, holding</dt>
      <dd>{formatSEK(holdingResult.gransbelopp)}</dd>
    </div>
    <div class="row">
      <dt>&Aring;rets gr&auml;nsbelopp, direkt</dt>
      <dd>{formatSEK(direktResult.gransbelopp)}</dd>
    </div>
    <div class="row">
      <dt>Skattebesparing {sparatPaverkar ? 'första året' : 'per år'}</dt>
      <dd class="positive">+{formatSEK(ar1.besparing)}</dd>
    </div>
    <div class="row">
      <dt>Holdingbolagets kostnad per &aring;r</dt>
      <dd class="negative">&minus;{formatSEK(breakEven.arligKostnad)}</dd>
    </div>
  </dl>

  {#if ar1.lonsamt && !sparatPaverkar && breakEven.startKostnad > 0}
    <p class="payback">
      {#if knappt}
        Vinsten &auml;r s&aring; liten att uppstartskostnaden p&aring; {formatSEK(breakEven.startKostnad)} tar mer &auml;n
        fem &aring;r att tj&auml;na in.
      {:else}
        Uppstartskostnaden p&aring; {formatSEK(breakEven.startKostnad)} &auml;r intj&auml;nad efter
        ca <strong>{breakEven.aterbetalningManader} {breakEven.aterbetalningManader === 1 ? 'månad' : 'månader'}</strong>.
      {/if}
    </p>
  {/if}

  <p class="explanation">
    {#if !holdingGerMer}
      {direktSkal}
    {:else if sparatPaverkar}
      Vid direkt &auml;gande r&auml;cker &aring;rets gr&auml;nsbelopp p&aring; {formatSEK(direktResult.gransbelopp)} och det
      sparade utrymmet p&aring; {formatSEK(sparatUtrymme)} till {ar1.lagbeskattatExtra > 0 ? 'en del av' : 'hela'}
      utdelningen, som d&aring; redan beskattas med 20&nbsp;%.
    {:else if breakEven.lagbeskattatExtra === 0}
      Hela utdelningen ryms redan i direkt&auml;gandets gr&auml;nsbelopp p&aring;
      {formatSEK(direktResult.gransbelopp)}, s&aring; holdingbolaget s&auml;nker inte skatten.
    {:else}
      {formatSEK(breakEven.lagbeskattatExtra)} av utdelningen beskattas med 20&nbsp;% i st&auml;llet
      f&ouml;r ca 50&nbsp;% tack vare holdingbolagets h&ouml;gre gr&auml;nsbelopp.
    {/if}
  </p>

  {#if ar1.lonsamt && !knappt}
    <div class="cta">
      <p class="cta-text">Vill du ha hj&auml;lp att s&auml;tta upp holdingbolaget?</p>
      <a href={mejl} class="btn btn-primary" data-umami-event="Mejl – break-even">Skicka mejl</a>
    </div>
  {/if}

  <p class="note">
    Skatten p&aring; ca 50&nbsp;% &auml;r en schablon; din marginalskatt beror p&aring; inkomst och kommun.
    J&auml;mf&ouml;relsen r&auml;knar bara p&aring; utdelningsutrymmet. Skatteuppskovet &mdash; att kunna &aring;terinvestera
    vinster i holdingbolaget utan privat skatt &mdash; kan g&ouml;ra ett holdingbolag l&ouml;nsamt &auml;nd&aring;.
  </p>

  <HoldingInputs
    {agarandel}
    bind:omkostnadsbeloppHolding
    bind:holdingKostnad
    bind:holdingStartKostnad
    bind:dotterbolagOverride
  />
</div>

<style>
  .svar {
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1.2;
    margin-bottom: var(--spacing-xs);
  }

  .hero {
    display: flex;
    flex-direction: column;
    margin-bottom: var(--spacing-md);
  }

  .hero-amount {
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }

  .hero-label {
    font-size: 0.85rem;
    color: var(--color-text-muted);
    margin-top: var(--spacing-xs);
  }

  .plan {
    background: var(--color-bg);
    border-radius: var(--border-radius-sm);
    padding: var(--spacing-sm) var(--spacing-md);
    margin-bottom: var(--spacing-md);
    max-width: 420px;
  }

  .plan-toggle {
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
    font-size: 0.875rem;
    cursor: pointer;
  }

  .plan-toggle input {
    accent-color: var(--color-primary);
    width: 16px;
    height: 16px;
    cursor: pointer;
  }

  .plan-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--spacing-sm);
    margin: var(--spacing-sm) 0;
    font-size: 0.875rem;
  }

  .plan-header .input-number {
    margin-left: auto;
  }

  .verdict {
    font-size: 1rem;
    margin-bottom: var(--spacing-md);
  }

  .ledger {
    max-width: 420px;
    margin-bottom: var(--spacing-md);
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--spacing-md);
    padding: var(--spacing-xs) 0;
    font-size: 0.9rem;
  }

  .row dd {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .positive {
    color: var(--color-success);
  }

  .negative {
    color: var(--color-danger);
  }

  .payback {
    font-size: 0.9rem;
    background: var(--color-success-bg);
    border-radius: var(--border-radius-sm);
    padding: var(--spacing-sm) var(--spacing-md);
    margin-bottom: var(--spacing-md);
  }

  .explanation {
    font-size: 0.9rem;
    color: var(--color-text);
    margin-bottom: var(--spacing-sm);
  }

  .cta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-md);
    flex-wrap: wrap;
    border: 1px solid var(--color-primary-light);
    background: var(--color-primary-bg);
    border-radius: var(--border-radius-sm);
    padding: var(--spacing-md);
    margin: var(--spacing-md) 0;
  }

  .cta-text {
    font-weight: 600;
    color: var(--color-primary);
  }

  .btn {
    display: inline-block;
    padding: 6px var(--spacing-md);
    border-radius: var(--border-radius-sm);
    font-size: 0.9rem;
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
    transition: opacity 0.15s;
  }

  .btn:hover {
    opacity: 0.85;
  }

  .btn-primary {
    background: var(--color-primary);
    color: #ffffff;
  }

  .note {
    font-size: 0.75rem;
    color: var(--color-text-muted);
    font-style: italic;
  }
</style>
