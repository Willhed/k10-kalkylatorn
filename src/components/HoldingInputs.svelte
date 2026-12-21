<script>
  import NumberField from './NumberField.svelte';

  let {
    agarandel,
    omkostnadsbeloppHolding = $bindable(),
    holdingKostnad = $bindable(),
    holdingStartKostnad = $bindable(),
    dotterbolagOverride = $bindable(),
  } = $props();

  let visaHjalp = $state(false);
</script>

<h3>Uppgifter om holdingbolaget</h3>
<p class="section-help">Vi r&auml;knar med att du &auml;ger holdingbolaget till 100&nbsp;% och att det &auml;ger din andel av bolaget.</p>

{#if agarandel <= 50}
  <div class="input-group">
    <div class="group-label">
      <label class="checkbox-row">
        <input type="checkbox" bind:checked={dotterbolagOverride} />
        <span>Best&auml;mmande inflytande</span>
      </label>
      <button
        type="button"
        class="help-btn"
        aria-expanded={visaHjalp}
        aria-controls="dotter-hjalp"
        aria-label="Förklaring: bestämmande inflytande"
        onclick={() => (visaHjalp = !visaHjalp)}
      >?</button>
    </div>
    {#if visaHjalp}
      <p id="dotter-hjalp" class="input-help">
        Kryssa i om holdingbolaget har best&auml;mmande inflytande (aktiebolagslagen 1 kap. 11 &sect;) via t.ex.
        r&ouml;stmajoritet, styrelsemajoritet eller avtal &mdash; trots att kapitalandelen &auml;r h&ouml;gst 50&nbsp;%.
        D&aring; r&auml;knas bolagets l&ouml;ner med i holdingbolagets l&ouml;neunderlag.
      </p>
    {/if}
  </div>
{/if}

<div class="falt">
<NumberField
  id="omkostnad-holding"
  label="Omkostnadsbelopp"
  bind:value={omkostnadsbeloppHolding}
  sliderMax={5_000_000}
  step={25_000}
  help="Vad du betalar för aktierna i holdingbolaget, t.ex. aktiekapitalet."
/>

<NumberField
  id="holding-kostnad"
  label="Årlig kostnad"
  bind:value={holdingKostnad}
  sliderMax={30_000}
  step={500}
  help="Bokföring, årsredovisning och bankavgifter för holdingbolaget."
/>

<NumberField
  id="holding-startkostnad"
  label="Uppstartskostnad"
  bind:value={holdingStartKostnad}
  sliderMax={30_000}
  step={500}
  help="Engångskostnad för att starta holdingbolaget: bolagsordning, registrering och rådgivning."
/>
</div>

<style>
  h3 {
    border-top: 1px solid var(--color-border);
    font-size: 1rem;
    font-weight: 600;
    margin-top: var(--spacing-lg);
    padding-top: var(--spacing-lg);
  }

  .section-help,
  .input-help {
    font-size: 0.8rem;
    color: var(--color-text-muted);
  }

  .section-help {
    margin-bottom: var(--spacing-md);
  }

  .input-group {
    margin-bottom: var(--spacing-md);
  }

  .group-label {
    display: flex;
    align-items: center;
    gap: var(--spacing-xs);
  }

  .checkbox-row {
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
    font-size: 0.9rem;
    cursor: pointer;
  }

  .checkbox-row input {
    accent-color: var(--color-primary);
    width: 16px;
    height: 16px;
    cursor: pointer;
  }

  .falt {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
    column-gap: var(--spacing-lg);
  }
</style>
