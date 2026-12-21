<script>
  import { mailtoLink } from '../lib/contact.js';
  import { DEKLARATIONSAR } from '../lib/constants.js';

  let { varden } = $props();
</script>

<header class="header">
  <h1>K10-kalkylatorn</h1>
  <p class="subtitle">F&ouml;r dig som &auml;ger ett f&aring;mansbolag. R&auml;kna ut hur mycket du kan dela ut till 20&nbsp;% skatt enligt nya 3:12-reglerna.</p>
  <nav class="ingangar" aria-label="Vad vill du g&ouml;ra?">
    <a href="#dina-uppgifter" class="ingang" data-umami-event="Ing&aring;ng – utdelning">
      <strong>R&auml;kna p&aring; utdelning</strong>
      <span>Planera {varden.ar}, med eller utan holdingbolag</span>
    </a>
    <a href="#k10" class="ingang" data-umami-event="Ing&aring;ng – K10">
      <strong>Skapa min K10</strong>
      <span>Inkomst&aring;r {DEKLARATIONSAR}, deklareras {DEKLARATIONSAR + 1}</span>
    </a>
  </nav>
  <p class="radgivning">
    Vill du ha personlig r&aring;dgivning?
    <a href={mailtoLink()} data-umami-event="Mejl – header">Skicka mejl</a>
  </p>
</header>

<style>
  .header {
    text-align: center;
    margin-bottom: var(--spacing-xl);
  }

  h1 {
    font-size: 2rem;
    font-weight: 700;
    color: var(--color-primary);
    margin-bottom: var(--spacing-xs);
  }

  .subtitle {
    color: var(--color-text-muted);
    font-size: 1.05rem;
    margin-bottom: var(--spacing-sm);
  }

  .ingangar {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--spacing-md);
    max-width: 720px;
    margin: var(--spacing-md) auto 0;
  }

  .ingang {
    display: flex;
    flex-direction: column;
    background: var(--color-surface);
    border: 1.5px solid var(--color-primary);
    border-radius: var(--border-radius-sm);
    color: var(--color-text-muted);
    font-size: 0.85rem;
    line-height: 1.4;
    padding: var(--spacing-sm) var(--spacing-md);
    text-decoration: none;
    transition: background-color 0.15s ease;
  }

  .ingang:hover {
    background: var(--color-primary-bg);
  }

  .ingang strong {
    color: var(--color-primary);
    font-size: 1rem;
  }

  .radgivning {
    color: var(--color-text-muted);
    font-size: 0.875rem;
    margin-top: var(--spacing-md);
  }

  .radgivning a {
    color: var(--color-primary);
    font-weight: 600;
  }
</style>
