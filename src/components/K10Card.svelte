<script>
  import { formatSEK, formatPercent } from '../lib/formatters.js';
  import { DEKLARATIONSAR, K10_BLANKETT } from '../lib/constants.js';
  import { aterstall, clamp, parseNumber, roundTo, handleBlur, handleFocus, handleKeydown } from '../lib/numberInput.js';
  import { beraknaK10, raknaDotterforetag, normaliseraPersonnummer, normaliseraOrgnr, skapaBlanketterSru, tillLatin1 } from '../lib/k10.js';
  import { lasUtkast, sparaUtkast, rensaUtkast } from '../lib/k10Utkast.js';

  // Steg 3 har egna fält för allt, eftersom K10 kräver de faktiska värdena medan panelen är
  // till för att pröva scenarier. Panelens värden kan hämtas med en knapp. Inget härifrån
  // följer med i den delbara länken eller lämnar webbläsaren. Uppgifterna finns kvar i fliken
  // vid omladdning, utom personnummer och namn (se k10Utkast.js).
  const LONEAR = DEKLARATIONSAR - 1;

  let {
    panelAr = $bindable(),
    agarandel = $bindable(),
    totalLonesumma = $bindable(),
    egenLon: panelLon = $bindable(),
    sparatUtrymme: panelSparat = $bindable(),
    omkostnadsbelopp: panelOmkostnad = $bindable(),
    ovrigaBolag: panelOvriga = $bindable(),
  } = $props();

  const utkast = lasUtkast();

  let personnummer = $state('');
  let namn = $state('');
  let orgnr = $state(utkast.orgnr);
  let aktierAgda = $state(utkast.aktierAgda);
  let aktierTotalt = $state(utkast.aktierTotalt);
  let lonesumma = $state(utkast.lonesumma);
  let sparatUtrymme = $state(utkast.sparatUtrymme);
  let omkostnadsbelopp = $state(utkast.omkostnadsbelopp);
  // Övriga fåmansbolag: { namn, andel (procent) }, som i panelen
  let ovrigaBolag = $state(utkast.ovrigaBolag);
  // Dotterföretag: { orgnr (som skrivet), loner, andel (procent) }; blanketten har plats för fyra
  let dotterforetag = $state(utkast.dotterforetag);
  // Blanketten har fyra rutor för organisationsnummer till dotterföretag där du eller
  // närstående har tagit ut lön (fältnamnstabellen: "Om löneuttag enligt ovan gjorts i
  // dotterföretag"). Övriga dotterföretag behöver organisationsnummer bara för beräkningen.
  const RUTOR_LONEUTTAG = 4;
  let dotterNr = $derived(dotterforetag.map((d) => normaliseraOrgnr(d.orgnr)));
  let dotterDubblett = $derived(dotterNr.map((nr, i) => !!nr && dotterNr.indexOf(nr) !== i));
  let dotterOk = $derived(dotterNr.every(Boolean) && !dotterDubblett.some(Boolean));
  let loneuttagNr = $derived(dotterNr.filter((nr, i) => nr && !dotterDubblett[i] && dotterforetag[i].loneuttag));
  let loneuttagOvriga = $derived(loneuttagNr.slice(RUTOR_LONEUTTAG));
  let fritextKopierad = $state(false);
  let fritext = $derived(
    `Lön till delägaren eller närstående har även tagits ut i ${loneuttagOvriga.length === 1 ? 'dotterföretaget' : 'dotterföretagen'} ${loneuttagOvriga
      .map((nr) => `${nr.slice(2, 8)}-${nr.slice(8)}`)
      .join(', ')}.`
  );
  async function kopieraFritext() {
    try {
      await navigator.clipboard.writeText(fritext);
      fritextKopierad = true;
      setTimeout(() => (fritextKopierad = false), 2000);
    } catch {
      fritextKopierad = false;
    }
  }
  let egenLon = $state(utkast.egenLon);
  let utdelning = $state(utkast.utdelning);
  let narstaendeTjanst = $state(utkast.narstaendeTjanst);
  let villkorOk = $state(utkast.villkorOk);

  let ifyllt = $derived(
    rensaUtkast({
      aktierAgda, aktierTotalt, lonesumma, egenLon, omkostnadsbelopp, sparatUtrymme, utdelning, narstaendeTjanst,
      orgnr, villkorOk, ovrigaBolag, dotterforetag,
    })
  );
  let harUppgifter = $derived(
    !!personnummer || !!namn || !!orgnr || JSON.stringify(ifyllt) !== JSON.stringify(rensaUtkast(null))
  );
  $effect(() => sparaUtkast(ifyllt));

  function rensaAllt() {
    ({
      aktierAgda, aktierTotalt, lonesumma, egenLon, omkostnadsbelopp, sparatUtrymme, utdelning, narstaendeTjanst,
      orgnr, villkorOk, ovrigaBolag, dotterforetag,
    } = rensaUtkast(null));
    personnummer = '';
    namn = '';
    hamtat = false;
  }

  // Vilka fälts förklaringar som är öppna
  let hjalp = $state({});

  // För över panelens värden när användaren har fyllt i sina faktiska siffror där.
  // Ägarandelen kan inte föras över: K10 kräver antalet aktier.
  let sammaAr = $derived(panelAr === DEKLARATIONSAR);
  let hamtat = $state(false);
  function hamtaFranPanelen() {
    // Löner och sparat utrymme hör till ett visst år och följer bara med när åren är samma
    if (sammaAr) {
      lonesumma = totalLonesumma;
      egenLon = panelLon;
      sparatUtrymme = panelSparat;
    }
    omkostnadsbelopp = panelOmkostnad;
    ovrigaBolag = panelOvriga.map((b) => ({ ...b }));
    hamtat = true;
  }

  // Åt andra hållet: för över K10:ans faktiska värden till panelen och visa holdingjämförelsen
  function visaHolding() {
    if (andelProcent >= 1) agarandel = andelProcent;
    panelAr = DEKLARATIONSAR;
    totalLonesumma = lonesumma;
    panelLon = egenLon;
    panelSparat = sparatUtrymme;
    panelOmkostnad = omkostnadsbelopp;
    panelOvriga = ovrigaBolag.map((b) => ({ ...b }));
    document.getElementById('steg-2')?.scrollIntoView();
  }

  const formatAntal = (n) => (n > 0 ? new Intl.NumberFormat('sv-SE').format(n) : '');

  let pnr = $derived(normaliseraPersonnummer(personnummer));
  let org = $derived(normaliseraOrgnr(orgnr));
  let aktierOk = $derived(aktierAgda > 0 && aktierTotalt >= aktierAgda);

  let k10 = $derived(
    aktierOk
      ? beraknaK10({
          aktierAgda,
          aktierTotalt,
          lonesumma,
          egenLon,
          omkostnadsbelopp,
          sparatUtrymme,
          utdelning,
          narstaendeTjanst,
          ovrigaAgarandelar: ovrigaBolag.map((b) => b.andel / 100),
          // Rader utan giltigt organisationsnummer räknas inte; nedladdningen spärras tills de rättas
          dotterforetag: dotterforetag
            .map((d, i) => ({ orgnr: dotterNr[i], loner: d.loner, andel: d.andel }))
            .filter((d, i) => d.orgnr && !dotterDubblett[i]),
        })
      : null
  );

  // Lönefältet börjar på 0 kr, vilket nollar det lönebaserade utrymmet via 50×-taket
  let lonebaseratUtanTak = $derived(k10?.rutor.find((r) => r.punkt === '4.12')?.belopp ?? 0);
  let lonSaknas = $derived(egenLon === 0 && lonebaseratUtanTak > 0);

  // Ägarandel i procent med två decimaler, som panelen
  let andelProcent = $derived(k10 ? Math.round(k10.andel * 10_000) / 100 : null);
  let andelSkiljer = $derived(andelProcent !== null && Math.abs(agarandel - andelProcent) >= 0.01);

  const AVSNITT = { A: 'A. Gränsbelopp', B: 'B. Utdelning', D: 'D. Lönebaserat utrymme' };
  let avsnitt = $derived(
    k10 ? Object.keys(AVSNITT).filter((a) => k10.rutor.some((r) => r.avsnitt === a)) : []
  );

  let kanLaddaNer = $derived(k10 && pnr && org && villkorOk && dotterOk);

  function laddaNer() {
    const sru = skapaBlanketterSru({ personnummer: pnr, namn, orgnr: org, aktierAgda, aktierTotalt, rutor: k10.rutor, dotterOrgnr: loneuttagNr });
    const url = URL.createObjectURL(new Blob([tillLatin1(sru)], { type: 'text/plain;charset=iso-8859-1' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BLANKETTER.SRU';
    a.click();
    URL.revokeObjectURL(url);
  }
</script>

<section class="step-three" id="k10">
  <h2><span class="step">Steg 3</span> Skapa din K10 f&ouml;r inkomst&aring;r {DEKLARATIONSAR}</h2>
  <p class="step-intro">
    Fyll i det som g&auml;llde 1 januari {DEKLARATIONSAR} och under {LONEAR}, s&aring; f&aring;r du
    K10:ans rutor och en fil att importera i Skatteverkets e-tj&auml;nst. G&auml;ller direkt
    &auml;gande.
  </p>
</section>

<div class="card k10-card">
  <div class="scope">
    <p>Verktyget t&auml;cker bara det enkla fallet. Det st&auml;mmer f&ouml;r dig om:</p>
    <ul>
      <li>bolaget och alla dess dotterf&ouml;retag &auml;r svenska,</li>
      <li>du &auml;gde aktierna hela {LONEAR} och vid ing&aring;ngen av {DEKLARATIONSAR},</li>
      <li>du varken k&ouml;pt, s&aring;lt, f&aring;tt, &auml;rvt eller gett bort aktier i bolaget under {DEKLARATIONSAR},</li>
      <li>du anv&auml;nder aktiernas faktiska omkostnadsbelopp, inte index- eller kapitalunderlagsregeln f&ouml;r &auml;ldre aktier,</li>
      <li>du inte har konvertibler, optioner eller andra r&auml;tter i bolaget (de deklareras p&aring; K10A),</li>
      <li>ingen make, maka eller sambo &auml;ger aktier i bolaget (sambo r&auml;knas om ni har varit gifta eller har eller har haft barn tillsammans).</li>
    </ul>
    <p class="hjalp-behovs">
      <strong>Ta hj&auml;lp av en skatter&aring;dgivare eller Skatteverket</strong> om bolaget har g&aring;tt i
      konkurs eller likvidation, eller om du har f&aring;tt dina aktier genom ett andelsbyte. D&aring;
      g&auml;ller s&auml;rskilda regler som verktyget inte r&auml;knar med.
    </p>
    <label class="checkbox-row">
      <input type="checkbox" bind:checked={villkorOk} />
      <span>Allt i listan st&auml;mmer f&ouml;r mig, och inget av fallen som kr&auml;ver hj&auml;lp g&auml;ller</span>
    </label>
  </div>

  <!-- Varje fält har en ?-knapp med förklaring; knapp i stället för hover så att det fungerar på mobil -->
  {#snippet rubrik(id, text, valfritt = false)}
    <div class="field-label">
      <label for="k10-{id}">{text}{#if valfritt}&nbsp;<em>(valfritt)</em>{/if}</label>
      <button
        type="button"
        class="help-btn"
        aria-expanded={!!hjalp[id]}
        aria-controls="k10-{id}-hjalp"
        aria-label="Förklaring: {text}"
        onclick={() => (hjalp[id] = !hjalp[id])}
      >?</button>
    </div>
  {/snippet}

  <div class="hamta">
    <p>
      Har du redan fyllt i dina faktiska v&auml;rden under <em>Dina uppgifter</em> h&ouml;gst upp? Knappen h&auml;mtar
      {#if sammaAr}
        l&ouml;nesumma ({formatSEK(totalLonesumma)}), din l&ouml;n ({formatSEK(panelLon)}), sparat utrymme ({formatSEK(panelSparat)}),
      {/if}
      omkostnadsbelopp ({formatSEK(panelOmkostnad)}) och
      {panelOvriga.length === 1 ? '1 övrigt bolag' : `${panelOvriga.length || 'inga'} övriga bolag`}.
      {#if !sammaAr}
        L&ouml;ner och sparat utrymme fyller du i sj&auml;lv, eftersom <em>Dina uppgifter</em> g&auml;ller {panelAr}
        och K10:an g&auml;ller {DEKLARATIONSAR}.
      {/if}
      {#if hamtat}
        <strong>H&auml;mtat.</strong> Kontrollera f&auml;lten nedan.
      {/if}
    </p>
    <button type="button" class="hamta-btn" onclick={hamtaFranPanelen}>H&auml;mta mina uppgifter</button>
  </div>

  <div class="fields">
    <fieldset class="grupp">
      <legend>Den 1 januari {DEKLARATIONSAR}</legend>
      <div class="grupp-falt">
      <div class="field">
        {@render rubrik('agda', 'Aktier du ägde')}
        <input
          id="k10-agda"
          class="input-number"
          type="text"
          inputmode="numeric"
          value={formatAntal(aktierAgda)}
          onfocus={handleFocus}
          onblur={(e) => handleBlur(e, 0, Infinity, (v) => (aktierAgda = v), formatAntal)}
          onkeydown={handleKeydown}
        />
        {#if hjalp.agda}
          <p id="k10-agda-hjalp" class="help">
            Antalet aktier, inte procent, som du sj&auml;lv &auml;gde vid &aring;rets b&ouml;rjan. Finns i
            bolagets aktiebok. Din &auml;garandel r&auml;knas fram ur antalet.
          </p>
        {/if}
      </div>
      <div class="field">
        {@render rubrik('totalt', 'Totalt antal aktier i bolaget')}
        <input
          id="k10-totalt"
          class="input-number"
          type="text"
          inputmode="numeric"
          value={formatAntal(aktierTotalt)}
          onfocus={handleFocus}
          onblur={(e) => handleBlur(e, 0, Infinity, (v) => (aktierTotalt = v), formatAntal)}
          onkeydown={handleKeydown}
        />
        {#if hjalp.totalt}
          <p id="k10-totalt-hjalp" class="help">
            Alla aktier i bolaget vid &aring;rets b&ouml;rjan, oavsett vem som &auml;ger dem. Finns i
            aktieboken och p&aring; bolagets registreringsbevis fr&aring;n Bolagsverket; kontrollera att
            antalet inte har &auml;ndrats sedan 1 januari.
          </p>
        {/if}
        {#if aktierAgda > 0 && aktierTotalt > 0 && !aktierOk}<small class="error">Du kan inte &auml;ga fler aktier &auml;n bolaget har.</small>{/if}
      </div>
      <div class="field">
        {@render rubrik('omkostnad', 'Omkostnadsbelopp för dina aktier')}
        <input
          id="k10-omkostnad"
          class="input-number"
          type="text"
          inputmode="numeric"
          value={formatSEK(omkostnadsbelopp)}
          onfocus={handleFocus}
          onblur={(e) => handleBlur(e, 0, Infinity, (v) => (omkostnadsbelopp = v), formatSEK)}
          onkeydown={handleKeydown}
        />
        {#if hjalp.omkostnad}
          <p id="k10-omkostnad-hjalp" class="help">
            Det belopp du hade f&aring;tt dra av om du s&aring;lt aktierna vid &aring;rets b&ouml;rjan, oftast vad
            du betalade f&ouml;r dem, t.ex. aktiekapitalet vid start. Tillskott som inte gjorts f&ouml;r att
            varaktigt tillf&ouml;ra bolaget kapital r&auml;knas inte. Ger r&auml;nta bara p&aring; det som
            &ouml;verstiger 100&nbsp;000&nbsp;kr.
          </p>
        {/if}
      </div>
      <div class="field ovriga">
        <div class="field-label">
          <span class="label-text">&Ouml;vriga f&aring;mansbolag du &auml;gde andelar i</span>
          <button
            type="button"
            class="help-btn"
            aria-expanded={!!hjalp.ovriga}
            aria-controls="k10-ovriga-hjalp"
            aria-label="Förklaring: övriga fåmansbolag"
            onclick={() => (hjalp.ovriga = !hjalp.ovriga)}
          >?</button>
        </div>
        {#if hjalp.ovriga}
          <p id="k10-ovriga-hjalp" class="help">
            Grundbeloppet f&aring;r bara r&auml;knas en g&aring;ng totalt. &Auml;ger du kvalificerade andelar
            i flera f&aring;mansbolag delas det mellan bolagen i f&ouml;rh&aring;llande till hur stora
            andelar du &auml;ger. Ange din &auml;garandel i vart och ett av de andra bolagen.
          </p>
        {/if}
        {#each ovrigaBolag as bolag, i}
          <div class="ovriga-row">
            <input
              class="ovriga-namn"
              type="text"
              placeholder="Bolag {i + 1}"
              aria-label="Namn på övrigt bolag {i + 1}"
              bind:value={ovrigaBolag[i].namn}
              onkeydown={handleKeydown}
            />
            <input
              class="input-number ovriga-andel"
              type="text"
              inputmode="numeric"
              aria-label="Din ägarandel i {bolag.namn || 'bolag ' + (i + 1)}"
              value={formatPercent(bolag.andel)}
              onfocus={handleFocus}
              onblur={(e) => {
                const val = parseNumber(e.target.value, { decimaltal: true });
                if (!isNaN(val)) {
                  ovrigaBolag[i].andel = clamp(roundTo(val, 2), 0.01, 100);
                  e.target.value = formatPercent(ovrigaBolag[i].andel);
                } else aterstall(e);
              }}
              onkeydown={handleKeydown}
            />
            <button type="button" class="remove-btn" onclick={() => ovrigaBolag.splice(i, 1)} aria-label="Ta bort {bolag.namn || 'bolag ' + (i + 1)}">&times;</button>
          </div>
        {/each}
        <button type="button" class="add-btn" onclick={() => ovrigaBolag.push({ namn: '', andel: 100 })}>+ L&auml;gg till bolag</button>
      </div>
      </div>
    </fieldset>
    <fieldset class="grupp">
      <legend>Under {LONEAR}</legend>
      <div class="grupp-falt">
      <div class="field">
        {@render rubrik('lonesumma', 'Bolagets kontanta löner')}
        <input
          id="k10-lonesumma"
          class="input-number"
          type="text"
          inputmode="numeric"
          value={formatSEK(lonesumma)}
          onfocus={handleFocus}
          onblur={(e) => handleBlur(e, 0, Infinity, (v) => (lonesumma = v), formatSEK)}
          onkeydown={handleKeydown}
        />
        {#if hjalp.lonesumma}
          <p id="k10-lonesumma-hjalp" class="help">
            Alla anst&auml;lldas utbetalda bruttol&ouml;ner under {LONEAR}, inklusive din egen. F&ouml;rm&aring;ner,
            kostnadsers&auml;ttningar och l&ouml;n som t&auml;cks av statliga l&ouml;nebidrag r&auml;knas inte.
            Det h&auml;r &auml;r det faktiska beloppet, inte det du provar med i steg 1.
          </p>
        {/if}
      </div>
      <div class="field">
        {@render rubrik('lon', 'Din eller närståendes lön')}
        <input
          id="k10-lon"
          class="input-number"
          type="text"
          inputmode="numeric"
          value={formatSEK(egenLon)}
          onfocus={handleFocus}
          onblur={(e) => handleBlur(e, 0, Infinity, (v) => (egenLon = v), formatSEK)}
          onkeydown={handleKeydown}
        />
        {#if hjalp.lon}
          <div id="k10-lon-hjalp" class="help">
            <p>
              <strong>Kontant l&ouml;n</strong> &auml;r utbetald bruttol&ouml;n under {LONEAR}, allts&aring;
              f&ouml;re skatt, inklusive bonus och semesterers&auml;ttning. F&ouml;rm&aring;ner som bil
              eller friskv&aring;rd r&auml;knas inte, och inte heller kostnadsers&auml;ttningar,
              pensionsavs&auml;ttningar, arbetsgivaravgifter eller utdelning.
            </p>
            <p>
              Ditt l&ouml;nebaserade utrymme f&aring;r vara h&ouml;gst 50 g&aring;nger den kontanta l&ouml;n som du
              eller n&aring;gon <strong>n&auml;rst&aring;ende</strong> fick fr&aring;n bolaget och dess dotterf&ouml;retag.
              Ange l&ouml;nen f&ouml;r den av er som fick mest, inte summan av allas l&ouml;ner. N&auml;rst&aring;ende &auml;r:
            </p>
            <ul>
              <li>make eller maka, och sambo som du har varit gift med eller har eller har haft barn med,</li>
              <li>f&ouml;r&auml;ldrar, mor- och farf&ouml;r&auml;ldrar,</li>
              <li>barn, barnbarn och deras barn i alla led, och deras makar (styv- och fosterbarn r&auml;knas som barn),</li>
              <li>syskon, syskons makar och syskons barn och barnbarn i alla led,</li>
              <li>d&ouml;dsbon d&auml;r du eller n&aring;gon av dessa &auml;r del&auml;gare.</li>
            </ul>
          </div>
        {/if}
        {#if lonSaknas}
          <small class="error" role="status">
            Med 0 kr i l&ouml;n blir det l&ouml;nebaserade utrymmet 0 kr. Fick du eller n&aring;gon
            n&auml;rst&aring;ende l&ouml;n kan det bli upp till {formatSEK(lonebaseratUtanTak)}.
          </small>
        {/if}
      </div>
      <div class="field ovriga">
        <div class="field-label">
          <span class="label-text">Dotterf&ouml;retag</span>
          <button
            type="button"
            class="help-btn"
            aria-expanded={!!hjalp.dotter}
            aria-controls="k10-dotter-hjalp"
            aria-label="Förklaring: dotterföretag"
            onclick={() => (hjalp.dotter = !hjalp.dotter)}
          >?</button>
        </div>
        {#if hjalp.dotter}
          <div id="k10-dotter-hjalp" class="help">
            <p>
              Ett bolag &auml;r dotterf&ouml;retag om ditt bolag har mer &auml;n h&auml;lften av r&ouml;sterna
              i det, eller p&aring; annat s&auml;tt best&auml;mmande inflytande, t.ex. r&auml;tt att utse mer
              &auml;n halva styrelsen. &Auml;ven bolag som &auml;gs via ett annat dotterf&ouml;retag r&auml;knas.
            </p>
            <p>
              Ange de kontanta l&ouml;nerna i dotterf&ouml;retaget under den tid ditt bolag &auml;gde det
              {LONEAR}, och ditt bolags andel. Kalkylatorn r&auml;knar med l&ouml;nerna g&aring;nger
              andelen. Ett handelsbolag eller kommanditbolag r&auml;knas bara om det &auml;gs till
              100&nbsp;%; organisationsnummer som b&ouml;rjar p&aring; 9 behandlas som s&aring;dana.
            </p>
            <p>
              Kryssa i om du eller n&auml;rst&aring;ende fick l&ouml;n fr&aring;n dotterf&ouml;retaget. D&aring;
              skrivs organisationsnumret in p&aring; blanketten, som har plats f&ouml;r fyra.
            </p>
          </div>
        {/if}
        {#each dotterforetag as d, i}
          {@const dr = dotterNr[i] ? raknaDotterforetag({ orgnr: dotterNr[i], loner: d.loner, andel: d.andel }) : null}
          <div class="dotter-row">
            <label class="dotter-cell dotter-orgnr-cell">
              <span>Organisationsnummer</span>
              <input
                class="dotter-orgnr"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                placeholder="NNNNNN-NNNN"
                bind:value={dotterforetag[i].orgnr}
                onkeydown={handleKeydown}
              />
            </label>
            <label class="dotter-cell">
              <span>Kontanta l&ouml;ner {LONEAR}</span>
              <input
                class="input-number"
                type="text"
                inputmode="numeric"
                value={formatSEK(d.loner)}
                onfocus={handleFocus}
                onblur={(e) => handleBlur(e, 0, Infinity, (v) => (dotterforetag[i].loner = v), formatSEK)}
                onkeydown={handleKeydown}
              />
            </label>
            <label class="dotter-cell">
              <span>Ditt bolags andel</span>
              <input
                class="input-number"
                type="text"
                inputmode="numeric"
                value={formatPercent(d.andel)}
                onfocus={handleFocus}
                onblur={(e) => {
                  const val = parseNumber(e.target.value, { decimaltal: true });
                  if (!isNaN(val)) {
                    dotterforetag[i].andel = clamp(roundTo(val, 2), 0.01, 100);
                    e.target.value = formatPercent(dotterforetag[i].andel);
                  } else aterstall(e);
                }}
                onkeydown={handleKeydown}
              />
            </label>
            <button type="button" class="remove-btn" onclick={() => dotterforetag.splice(i, 1)} aria-label="Ta bort dotterföretag {i + 1}">&times;</button>
          </div>
          <label class="checkbox-row dotter-uttag">
            <input type="checkbox" bind:checked={dotterforetag[i].loneuttag} />
            <span>Du eller n&auml;rst&aring;ende fick l&ouml;n h&auml;rifr&aring;n {LONEAR}</span>
          </label>
          {#if d.orgnr && !dotterNr[i]}
            <small class="error">Kontrollera organisationsnumret.</small>
          {:else if !d.orgnr}
            <small>Organisationsnummer kr&auml;vs f&ouml;r att avg&ouml;ra om bolaget &auml;r ett handelsbolag.</small>
          {:else if dotterDubblett[i]}
            <small class="error">Samma dotterf&ouml;retag finns redan ovan.</small>
          {:else if dr?.handelsbolag && d.andel < 100}
            <small class="error">Handelsbolag r&auml;knas bara om ditt bolag &auml;ger 100&nbsp;%. L&ouml;nerna tas inte med.</small>
          {:else if dr}
            <small>R&auml;knas med {formatSEK(dr.raknas)}.</small>
          {/if}
        {/each}
        <button type="button" class="add-btn" onclick={() => dotterforetag.push({ orgnr: '', loner: 0, andel: 100, loneuttag: false })}>+ L&auml;gg till dotterf&ouml;retag</button>
        {#if loneuttagOvriga.length}
          <div class="fritext">
            <p>
              Blanketten har bara plats f&ouml;r fyra dotterf&ouml;retag med l&ouml;neuttag. Skriv de
              &ouml;vriga under <em>&Ouml;vriga upplysningar</em> i e-tj&auml;nsten:
            </p>
            <p class="fritext-text">{fritext}</p>
            <button type="button" class="hamta-btn" onclick={kopieraFritext}>
              {fritextKopierad ? 'Kopierad!' : 'Kopiera texten'}
            </button>
          </div>
        {/if}
      </div>
      </div>
    </fieldset>
    <fieldset class="grupp">
      <legend>Utdelning och sparat utrymme</legend>
      <div class="grupp-falt">
      <div class="field">
        {@render rubrik('utdelning', `Utdelning du fått under ${DEKLARATIONSAR}`)}
        <input
          id="k10-utdelning"
          class="input-number"
          type="text"
          inputmode="numeric"
          value={formatSEK(utdelning)}
          onfocus={handleFocus}
          onblur={(e) => handleBlur(e, 0, Infinity, (v) => (utdelning = v), formatSEK)}
          onkeydown={handleKeydown}
        />
        {#if hjalp.utdelning}
          <p id="k10-utdelning-hjalp" class="help">
            Utdelning f&ouml;re skatt som du kunde f&ouml;rfoga &ouml;ver under {DEKLARATIONSAR}, det vill
            s&auml;ga som betalades ut eller fanns tillg&auml;nglig f&ouml;r dig. Oftast den som beslutades
            p&aring; &aring;rsst&auml;mman. Har du inte f&aring;tt n&aring;gon, l&aring;t den vara 0 kr;
            d&aring; sparas hela gr&auml;nsbeloppet till n&auml;sta &aring;r.
          </p>
        {/if}
      </div>
      <div class="field">
        {@render rubrik('narst', 'Närståendes utdelning som beskattas som tjänst')}
        <input
          id="k10-narst"
          class="input-number"
          type="text"
          inputmode="numeric"
          value={formatSEK(narstaendeTjanst)}
          onfocus={handleFocus}
          onblur={(e) => handleBlur(e, 0, Infinity, (v) => (narstaendeTjanst = v), formatSEK)}
          onkeydown={handleKeydown}
        />
        {#if hjalp.narst}
          <p id="k10-narst-hjalp" class="help">
            Du och dina n&auml;rst&aring;ende delar p&aring; ett tak f&ouml;r hur mycket utdelning fr&aring;n bolaget som
            beskattas som tj&auml;nst: {formatSEK(K10_BLANKETT.takTjanstUtdelning)} f&ouml;r {DEKLARATIONSAR}. Ange summan av p. 2.3
            p&aring; deras K10 f&ouml;r samma bolag. Har ingen n&auml;rst&aring;ende f&aring;tt utdelning &ouml;ver sitt
            gr&auml;nsbelopp, l&aring;t den vara 0 kr.
          </p>
        {/if}
      </div>
      <div class="field">
        {@render rubrik('sparat', `Sparat utrymme från K10 för ${LONEAR}`)}
        <input
          id="k10-sparat"
          class="input-number"
          type="text"
          inputmode="numeric"
          value={formatSEK(sparatUtrymme)}
          onfocus={handleFocus}
          onblur={(e) => handleBlur(e, 0, Infinity, (v) => (sparatUtrymme = v), formatSEK)}
          onkeydown={handleKeydown}
        />
        {#if hjalp.sparat}
          <p id="k10-sparat-hjalp" class="help">
            St&aring;r p&aring; din K10 f&ouml;r {LONEAR} som <em>Sparat utdelningsutrymme till n&auml;sta &aring;r</em>:
            p. 1.11 om du anv&auml;nde f&ouml;renklingsregeln, p. 2.12 om du anv&auml;nde huvudregeln.
            Fick du ingen utdelning {LONEAR} sparas hela gr&auml;nsbeloppet, p. 1.5 respektive p. 2.6.
            Har du inget sparat utrymme, l&aring;t den vara 0 kr.
          </p>
        {/if}
      </div>
      </div>
    </fieldset>
  </div>

  {#if k10 && !villkorOk}
    <p class="note" role="status">Bekr&auml;fta h&ouml;gst upp att verktyget passar ditt fall f&ouml;r att se din K10.</p>
  {:else if k10}
    <p class="andel">Din &auml;garandel enligt antalet aktier: {formatPercent(andelProcent)}</p>
    {#if andelSkiljer}
      <p class="andel-skiljer">
        Steg 1 r&auml;knar med {formatPercent(agarandel)}.
        {#if andelProcent >= 1}
          <button type="button" class="link-btn" onclick={() => (agarandel = andelProcent)}>
            Anv&auml;nd {formatPercent(andelProcent)} i steg 1
          </button>
        {/if}
      </p>
    {/if}

    <div class="table-wrapper">
      <table>
        {#each avsnitt as a}
          <tbody>
            <tr class="avsnitt"><th colspan="3" scope="colgroup">{AVSNITT[a]}</th></tr>
            {#each k10.rutor.filter((r) => r.avsnitt === a) as r}
              <tr class:total={r.punkt === '1.6' || r.punkt === '2.10'}>
                <td class="punkt">{r.punkt}</td>
                <td>{r.text}</td>
                <td class="val">{formatSEK(r.belopp)}</td>
              </tr>
            {/each}
          </tbody>
        {/each}
      </table>
    </div>

    {#if k10.lonebaseratBegransat && egenLon > 0}
      <p class="note">Det l&ouml;nebaserade utrymmet i p. 1.2 &auml;r begr&auml;nsat till 50 &times; din eller n&auml;rst&aring;endes l&ouml;n.</p>
    {/if}

    <dl class="summary">
      {#if utdelning > 0}
        <div><dt>Till Inkomstdeklaration 1, p. 1.7 (tj&auml;nst)</dt><dd>{formatSEK(k10.tjanst)}</dd></div>
        <div><dt>Till Inkomstdeklaration 1, p. 7.2 (kapital)</dt><dd>{formatSEK(k10.kapital)}</dd></div>
      {/if}
      <div><dt>Sparat utdelningsutrymme till n&auml;sta &aring;r</dt><dd>{formatSEK(k10.sparatTillNastaAr)}</dd></div>
    </dl>

    <div class="till-holding">
      <p>Skulle ett holdingbolag ge dig mer utdelningsutrymme?</p>
      <button type="button" class="hamta-btn" onclick={visaHolding} data-umami-event="K10 till holding">
        Se om ett holdingbolag l&ouml;nar sig med dina siffror
      </button>
      <small>Dina v&auml;rden f&ouml;rs &ouml;ver till steg 1 och kalkylatorn visar j&auml;mf&ouml;relsen i steg 2 f&ouml;r utdelning {DEKLARATIONSAR}.</small>
    </div>

    <h3 class="ladda-ner-rubrik">Ladda ner din K10</h3>
    <p class="note">Personnummer och organisationsnummer beh&ouml;vs bara i filen.</p>
    <div class="fields">
    <fieldset class="grupp">
      <legend>Du och bolaget</legend>
      <div class="grupp-falt">
      <div class="field">
        {@render rubrik('pnr', 'Ditt personnummer')}
        <input id="k10-pnr" type="text" inputmode="numeric" autocomplete="off" placeholder="&Aring;&Aring;&Aring;&Aring;MMDD-NNNN" bind:value={personnummer} />
        {#if hjalp.pnr}
          <p id="k10-pnr-hjalp" class="help">
            Tolv siffror, med &aring;rhundradet f&ouml;rst. Personnumret skrivs bara in i filen och
            skickas ingenstans.
          </p>
        {/if}
        {#if personnummer && !pnr}<small class="error">Ange tolv siffror, t.ex. 19800101-1234.</small>{/if}
      </div>
      <div class="field">
        {@render rubrik('namn', 'Ditt namn', true)}
        <input id="k10-namn" type="text" autocomplete="off" bind:value={namn} />
        {#if hjalp.namn}
          <p id="k10-namn-hjalp" class="help">Visas p&aring; kvittot n&auml;r du l&auml;mnar filen. P&aring;verkar inte ber&auml;kningen.</p>
        {/if}
      </div>
      <div class="field">
        {@render rubrik('orgnr', 'Bolagets organisationsnummer')}
        <input id="k10-orgnr" type="text" inputmode="numeric" autocomplete="off" placeholder="NNNNNN-NNNN" bind:value={orgnr} />
        {#if hjalp.orgnr}
          <p id="k10-orgnr-hjalp" class="help">
            Tio siffror f&ouml;r bolaget vars aktier K10:an g&auml;ller. Finns p&aring; registreringsbeviset
            och i bolagets årsredovisning.
          </p>
        {/if}
        {#if orgnr && !org}<small class="error">Kontrollera organisationsnumret.</small>{/if}
      </div>
      </div>
    </fieldset>
    </div>

    <button type="button" class="download-btn" disabled={!kanLaddaNer} onclick={laddaNer} data-umami-event="Ladda ner K10">
      Ladda ner K10 som SRU-fil
    </button>
    {#if !kanLaddaNer}
      <p class="note">Fyll i personnummer och organisationsnummer, och r&auml;tta eventuella fel vid dotterf&ouml;retagen.</p>
    {/if}

    <p class="howto">
      Importera filen i e-tj&auml;nsten Inkomstdeklaration 1 n&auml;r den &ouml;ppnar v&aring;ren {DEKLARATIONSAR + 1}:
      fliken <em>Bilagor</em>, <em>Importera</em> vid K10. Kontrollera alltid uppgifterna i e-tj&auml;nsten
      innan du skriver under &ndash; du ansvarar sj&auml;lv f&ouml;r din deklaration. Filen skapas i din
      webbl&auml;sare; personnumret skickas ingenstans och sparas inte.
    </p>
  {:else}
    <p class="note">Ange antalet aktier f&ouml;r att se din K10.</p>
  {/if}

  <div class="sparas">
    <p>
      Det du fyller i h&auml;r finns kvar i den h&auml;r fliken om sidan laddas om, men inte n&auml;r du
      har st&auml;ngt den. Personnummer och namn sparas inte. Rensa n&auml;r du &auml;r klar om du delar dator
      med n&aring;gon.
    </p>
    {#if harUppgifter}
      <button type="button" class="hamta-btn" onclick={rensaAllt}>Rensa steg 3</button>
    {/if}
  </div>
</div>

<style>
  .step-three {
    margin: var(--spacing-2xl) 0 var(--spacing-md);
  }

  .step-three h2 {
    font-size: 1.15rem;
    font-weight: 600;
    color: var(--color-primary);
    margin-bottom: var(--spacing-xs);
  }

  .step {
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

  .scope {
    background: var(--color-primary-bg);
    border-radius: var(--border-radius-sm);
    padding: var(--spacing-md);
    font-size: 0.85rem;
    margin-bottom: var(--spacing-lg);
  }

  .scope ul {
    margin: var(--spacing-xs) 0 var(--spacing-sm) var(--spacing-lg);
  }

  .hjalp-behovs {
    border-top: 1px solid var(--color-border);
    margin: var(--spacing-sm) 0;
    padding-top: var(--spacing-sm);
  }

  .checkbox-row {
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
    font-weight: 600;
    cursor: pointer;
  }

  .checkbox-row input {
    accent-color: var(--color-primary);
    width: 16px;
    height: 16px;
  }

  .fields {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-lg);
    margin-bottom: var(--spacing-lg);
  }

  /* Fälten grupperas efter tidpunkt, så att etiketterna kan vara korta och raderna linjera */
  .grupp {
    border: none;
    min-width: 0;
  }

  .grupp legend {
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--color-text-muted);
    margin-bottom: var(--spacing-sm);
  }

  .grupp-falt {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: var(--spacing-md) var(--spacing-lg);
    align-items: start;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-xs);
    font-size: 0.9rem;
    font-weight: 500;
  }

  .field-label label {
    font-weight: 500;
  }

  .field-label em {
    font-weight: 400;
    color: var(--color-text-muted);
  }

  /* ?-knappen följer textflödet efter sista ordet */
  .field-label .help-btn {
    margin-left: 4px;
    vertical-align: 1px;
  }

  .help {
    font-size: 0.8rem;
    font-weight: 400;
    color: var(--color-text-muted);
    line-height: 1.5;
  }

  .help p + p,
  .help ul {
    margin-top: var(--spacing-xs);
  }

  .help ul {
    padding-left: var(--spacing-lg);
  }

  .field input[type="text"]:not(.input-number) {
    font-family: inherit;
    font-size: 1rem;
    padding: 4px 8px;
    border: 1.5px solid var(--color-input-border);
    border-radius: 6px;
    color: var(--color-text);
  }

  .field input:focus {
    outline: none;
    border-color: var(--color-primary);
  }

  /* Beloppsfälten står under etiketten här, inte bredvid */
  .field .input-number {
    text-align: left;
    width: 100%;
    max-width: none;
    border-color: var(--color-border);
  }

  .field small {
    font-size: 0.78rem;
    font-weight: 400;
    color: var(--color-text-muted);
  }

  .field small.error {
    color: var(--color-danger);
  }

  .andel {
    font-size: 0.85rem;
    color: var(--color-text-muted);
    margin-bottom: var(--spacing-sm);
  }

  .andel-skiljer {
    font-size: 0.85rem;
    margin: calc(-1 * var(--spacing-xs)) 0 var(--spacing-sm);
  }

  .link-btn {
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    font-weight: 600;
    color: var(--color-primary);
    text-decoration: underline;
    cursor: pointer;
  }

  .till-holding {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-xs);
    background: var(--color-primary-bg);
    border-radius: var(--border-radius-sm);
    padding: var(--spacing-md);
    margin-bottom: var(--spacing-xl);
    font-size: 0.9rem;
  }

  .till-holding p {
    font-weight: 600;
  }

  .till-holding small {
    font-size: 0.8rem;
    color: var(--color-text-muted);
  }

  .ladda-ner-rubrik {
    font-size: 1rem;
    font-weight: 600;
    color: var(--color-primary);
  }

  .ladda-ner-rubrik + .note {
    margin: 0 0 var(--spacing-md);
  }

  .hamta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--spacing-sm) var(--spacing-md);
    font-size: 0.85rem;
    margin-bottom: var(--spacing-lg);
  }

  .hamta-btn {
    background: none;
    border: 1px solid var(--color-border);
    border-radius: 6px;
    color: var(--color-primary);
    cursor: pointer;
    font-family: inherit;
    font-size: 0.85rem;
    font-weight: 600;
    padding: 4px 10px;
    text-align: left;
  }

  .hamta-btn:hover {
    border-color: var(--color-primary);
  }

  .ovriga {
    grid-column: 1 / -1;
  }

  .label-text {
    font-weight: 500;
  }

  .ovriga-row {
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
    max-width: 32rem;
  }

  /* Organisationsnummer, löner, andel och ta bort på en rad; på smal skärm hamnar
     organisationsnumret på egen rad överst */
  .dotter-row {
    display: grid;
    grid-template-columns: 11rem 1fr 6.5rem auto;
    align-items: end;
    gap: var(--spacing-sm);
    max-width: 40rem;
    /* Linje mellan dotterföretagen så att raderna inte flyter ihop */
    border-top: 1px solid var(--color-border);
    padding-top: var(--spacing-sm);
    margin-top: var(--spacing-xs);
  }

  .checkbox-row.dotter-uttag {
    font-size: 0.85rem;
    font-weight: 400;
  }

  .fritext {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--spacing-xs);
    background: var(--color-accent-light);
    border-radius: var(--border-radius-sm);
    padding: var(--spacing-sm) var(--spacing-md);
    font-size: 0.85rem;
    font-weight: 400;
    max-width: 40rem;
  }

  .fritext-text {
    font-family: ui-monospace, monospace;
    font-size: 0.8rem;
  }

  .dotter-cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .dotter-cell span {
    font-size: 0.75rem;
    font-weight: 400;
    color: var(--color-text-muted);
  }

  .dotter-orgnr {
    font-family: inherit;
    font-size: 0.95rem;
    padding: 4px 8px;
    border: 1.5px solid var(--color-input-border);
    border-radius: 6px;
    color: var(--color-text);
  }

  .dotter-row .remove-btn {
    margin-bottom: 4px;
  }

  @media (max-width: 480px) {
    .dotter-row {
      grid-template-columns: 1fr 6.5rem auto;
    }

    .dotter-orgnr-cell {
      grid-column: 1 / -1;
    }
  }

  .ovriga-namn {
    flex: 1;
    min-width: 0;
    font-family: inherit;
    font-size: 0.95rem;
    padding: 4px 8px;
    border: 1.5px solid var(--color-input-border);
    border-radius: 6px;
    color: var(--color-text);
  }

  .field .ovriga-andel {
    width: 6.5em;
    flex: none;
    text-align: right;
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
  }

  .remove-btn:hover {
    color: var(--color-danger);
    border-color: var(--color-danger);
  }

  .add-btn {
    align-self: flex-start;
    background: none;
    border: 1px dashed var(--color-border);
    border-radius: 6px;
    color: var(--color-primary);
    cursor: pointer;
    font-family: inherit;
    font-size: 0.85rem;
    padding: var(--spacing-xs) var(--spacing-md);
  }

  .add-btn:hover {
    border-color: var(--color-primary);
  }

  .table-wrapper {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.9rem;
  }

  td {
    padding: var(--spacing-xs) var(--spacing-sm);
    border-bottom: 1px solid var(--color-border);
  }

  .avsnitt th {
    text-align: left;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-muted);
    padding: var(--spacing-md) var(--spacing-sm) var(--spacing-xs);
  }

  .punkt {
    width: 3.5em;
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .val {
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  tr.total td {
    font-weight: 700;
  }

  .summary {
    margin: var(--spacing-lg) 0;
    max-width: 480px;
  }

  .summary div {
    display: flex;
    justify-content: space-between;
    gap: var(--spacing-md);
    font-size: 0.9rem;
    padding: var(--spacing-xs) 0;
  }

  .summary dd {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .download-btn {
    background: var(--color-primary);
    color: #ffffff;
    border: none;
    border-radius: 6px;
    font-family: inherit;
    font-size: 0.95rem;
    font-weight: 600;
    padding: var(--spacing-sm) var(--spacing-lg);
    cursor: pointer;
  }

  .download-btn:disabled {
    background: var(--color-border);
    color: var(--color-text-muted);
    cursor: not-allowed;
  }

  .note {
    font-size: 0.8rem;
    color: var(--color-text-muted);
    margin-top: var(--spacing-sm);
  }

  .sparas {
    border-top: 1px solid var(--color-border);
    color: var(--color-text-muted);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-sm) var(--spacing-md);
    font-size: 0.8rem;
    margin-top: var(--spacing-lg);
    padding-top: var(--spacing-md);
  }

  .sparas p {
    flex: 1 1 18rem;
  }

  .howto {
    font-size: 0.85rem;
    margin-top: var(--spacing-lg);
  }
</style>
