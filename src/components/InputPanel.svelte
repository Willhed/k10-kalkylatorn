<script>
  import { formatSEK, formatPercent } from '../lib/formatters.js';
  import { aterstall, clamp, parseNumber, roundTo, handleFocus, handleKeydown } from '../lib/numberInput.js';
  import { UTDELNINGSAR_VAL } from '../lib/constants.js';
  import NumberField from './NumberField.svelte';

  let {
    ar = $bindable(),
    varden,
    agarandel = $bindable(),
    totalLonesumma = $bindable(),
    egenLon = $bindable(),
    omkostnadsbeloppDirekt = $bindable(),
    sparatUtrymme = $bindable(),
    ovrigaBolag = $bindable(),
    exempel,
    shareUrl,
  } = $props();

  // Förklaringar för fält som inte är sifferfält; sifferfälten hanterar sina egna
  let hjalp = $state({ ovriga: false });

  let kopierad = $state(false);
  let kopieringsfel = $state(false);

  async function kopieraLank() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      kopierad = true;
      kopieringsfel = false;
      setTimeout(() => (kopierad = false), 2000);
    } catch {
      kopieringsfel = true;
    }
  }
</script>

<div class="card input-panel" id="dina-uppgifter">
  <div class="panel-header">
    <h2>Dina uppgifter</h2>
    <button type="button" class="share-btn" onclick={kopieraLank} data-umami-event="Kopiera länk">
      {kopierad ? 'Kopierad!' : 'Kopiera länk'}
    </button>
  </div>
  {#if kopieringsfel}
    <p class="input-help">Kunde inte kopiera. Kopiera l&auml;nken fr&aring;n adressf&auml;ltet i st&auml;llet.</p>
  {/if}

  {#if exempel}
    <p class="exempel"><strong>Exempel.</strong> Byt till dina egna siffror, s&aring; f&ouml;ljer resultatet med.</p>
  {/if}

  <fieldset class="ar-val">
    <legend>Utdelning under</legend>
    {#each UTDELNINGSAR_VAL as val}
      <label>
        <input type="radio" name="utdelningsar" value={val} bind:group={ar} />
        <span>{val}</span>
      </label>
    {/each}
  </fieldset>

  <NumberField
    id="agarandel"
    label="Din ägarandel"
    bind:value={agarandel}
    min={1}
    max={100}
    sliderMax={100}
    step={0.05}
    format={formatPercent}
    decimals={2}
    help="Din andel av aktierna i bolaget."
  />

  <NumberField
    id="lonesumma"
    label="Total lönesumma i bolaget"
    bind:value={totalLonesumma}
    sliderMax={15_000_000}
    step={50_000}
    help="Alla anställdas utbetalda bruttolöner under {varden.loneAr}, inklusive dina egna. Förmåner och lön som täcks av statliga lönebidrag räknas inte."
  />

  <NumberField
    id="egen-lon"
    label="Din lön {varden.loneAr}"
    bind:value={egenLon}
    sliderMax={1_500_000}
    step={10_000}
    help="Kontant bruttolön från bolaget under {varden.loneAr}, inklusive lön från dotterföretag. Fick en närstående, t.ex. make eller förälder, högre lön från bolaget anger du den i stället. Det lönebaserade utrymmet får vara högst 50 gånger beloppet."
  />

  <NumberField
    id="omkostnad-direkt"
    label="Omkostnadsbelopp"
    bind:value={omkostnadsbeloppDirekt}
    sliderMax={5_000_000}
    step={25_000}
    help="Vad du betalade för aktierna i bolaget, t.ex. aktiekapitalet vid start."
  />

  <NumberField
    id="sparat-utrymme"
    label="Sparat utdelningsutrymme"
    bind:value={sparatUtrymme}
    sliderMax={3_000_000}
    step={10_000}
    help="Outnyttjat utdelningsutrymme från tidigare år. Finns på din K10 för {varden.loneAr}, som sparat utdelningsutrymme till nästa år."
  />

  <div class="input-group ovriga-group">
    <div class="group-label">
      <span class="label-text">&Ouml;vriga f&aring;mansbolag du &auml;ger</span>
      <button
        type="button"
        class="help-btn"
        aria-expanded={hjalp.ovriga}
        aria-controls="ovriga-hjalp"
        aria-label="Förklaring: övriga fåmansbolag"
        onclick={() => (hjalp.ovriga = !hjalp.ovriga)}
      >?</button>
    </div>
    {#if hjalp.ovriga}
      <p id="ovriga-hjalp" class="input-help">
        Grundbeloppet (4 &times; IBB) &auml;r gemensamt f&ouml;r alla dina f&aring;mansbolag.
        &Auml;ger du andelar i fler bolag delas det mellan dem.
      </p>
    {/if}
    {#each ovrigaBolag as bolag, i}
      <div class="ovriga-row">
        <input
          class="ovriga-namn"
          type="text"
          placeholder="Bolag {i + 1}"
          aria-label="Namn på bolag {i + 1}"
          bind:value={ovrigaBolag[i].namn}
          onkeydown={handleKeydown}
        />
        <input
          class="input-number"
          type="text"
          inputmode="numeric"
          aria-label="Ägarandel i {bolag.namn || 'bolag ' + (i + 1)}"
          value={formatPercent(bolag.andel)}
          onfocus={handleFocus}
          onblur={(e) => {
            const val = parseNumber(e.target.value, { decimaltal: true });
            if (!isNaN(val)) {
              ovrigaBolag[i].andel = clamp(roundTo(val, 2), 1, 100);
              e.target.value = formatPercent(ovrigaBolag[i].andel);
            } else aterstall(e);
          }}
          onkeydown={handleKeydown}
        />
        <button class="remove-btn" onclick={() => ovrigaBolag.splice(i, 1)} aria-label="Ta bort {bolag.namn || 'Bolag ' + (i + 1)}">&times;</button>
      </div>
    {/each}
    <button class="add-btn" onclick={() => ovrigaBolag.push({ namn: '', andel: 100 })}>+ L&auml;gg till bolag</button>
  </div>
</div>

<style>
  /* Tätare än standard, så att alla fält ryms på en vanlig laptop */
  .input-panel :global(.field) {
    margin-bottom: 1.05rem;
  }

  .exempel {
    background: var(--color-accent-light);
    border-radius: var(--border-radius-sm);
    font-size: 0.85rem;
    margin-bottom: var(--spacing-md);
    padding: var(--spacing-sm) var(--spacing-md);
  }

  .ar-val {
    display: flex;
    align-items: center;
    gap: var(--spacing-xs);
    border: none;
    margin-bottom: var(--spacing-lg);
  }

  .ar-val legend {
    float: left;
    margin-right: auto;
    font-weight: 500;
    font-size: 0.95rem;
  }

  .ar-val label {
    position: relative;
    cursor: pointer;
  }

  .ar-val input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }

  .ar-val span {
    display: block;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    color: var(--color-primary);
    font-size: 0.9rem;
    font-weight: 600;
    padding: 4px 12px;
  }

  .ar-val input:checked + span {
    background: var(--color-primary);
    border-color: var(--color-primary);
    color: #ffffff;
  }

  .ar-val input:focus-visible + span {
    outline: 2px solid var(--color-primary);
    outline-offset: 2px;
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--spacing-sm);
    margin-bottom: var(--spacing-lg);
  }

  .input-panel h2 {
    font-size: 1.15rem;
    font-weight: 600;
    color: var(--color-primary);
  }

  .share-btn {
    background: none;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    color: var(--color-primary);
    cursor: pointer;
    font-family: inherit;
    font-size: 0.8rem;
    font-weight: 600;
    padding: 4px 10px;
    transition: border-color 0.15s ease;
  }

  .share-btn:hover {
    border-color: var(--color-primary);
  }

  .input-group {
    margin-bottom: var(--spacing-lg);
  }

  .group-label {
    display: flex;
    align-items: center;
    gap: var(--spacing-xs);
  }

  .label-text {
    font-weight: 500;
    font-size: 0.95rem;
  }

  .input-group:last-child {
    margin-bottom: 0;
  }

  .input-help {
    font-size: 0.8rem;
    color: var(--color-text-muted);
    margin-top: var(--spacing-xs);
    font-style: italic;
  }

  .ovriga-group {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 8px;
    padding: var(--spacing-sm) var(--spacing-md);
  }

  .ovriga-row {
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
    margin-top: var(--spacing-sm);
  }

  /* "100 %" behöver mindre plats än beloppsfälten; resten går till bolagsnamnet */
  .ovriga-row .input-number {
    width: 5em;
  }

  .ovriga-namn {
    flex: 1;
    font-size: 0.85rem;
    color: var(--color-text);
    background: transparent;
    border: 1.5px solid var(--color-input-border);
    border-radius: 6px;
    padding: 3px 8px;
    font-family: inherit;
    transition: border-color 0.15s ease, background-color 0.15s ease;
    min-width: 0;
  }

  .ovriga-namn::placeholder {
    color: var(--color-text-muted);
    font-style: italic;
  }

  .ovriga-namn:focus {
    outline: none;
    border-color: var(--color-primary);
    background: white;
  }

  .remove-btn {
    background: none;
    border: 1px solid var(--color-border);
    border-radius: 4px;
    color: var(--color-text-muted);
    cursor: pointer;
    font-size: 1rem;
    line-height: 1;
    padding: 2px 7px;
    transition: color 0.15s ease, border-color 0.15s ease;
  }

  .remove-btn:hover {
    color: var(--color-danger);
    border-color: var(--color-danger);
  }

  .add-btn {
    display: block;
    width: 100%;
    margin-top: var(--spacing-sm);
    background: none;
    border: 1px dashed var(--color-border);
    border-radius: 6px;
    color: var(--color-primary);
    cursor: pointer;
    font-size: 0.85rem;
    font-family: inherit;
    padding: var(--spacing-xs) var(--spacing-sm);
    text-align: center;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }

  .add-btn:hover {
    background: var(--color-surface);
    border-color: var(--color-primary);
  }

</style>
