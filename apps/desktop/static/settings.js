// Smart POS device settings (runs in the local settings window; talks to the app through window.desktopSettings).
const api = window.desktopSettings
const $ = (sel, root = document) => root.querySelector(sel)
const show = (el, on) => { el.hidden = !on }
let state = null

async function start() {
  state = await api.get()
  $('#subtitle').textContent = state.firstRun ? 'Welcome! Connect this device to your Smart POS.' : 'Device settings'
  if (state.platform === 'darwin') $('#shortcut').textContent = '⌘⇧,'
  show($('#win-note'), state.platform === 'win32')
  show($('#lock-cancel'), !state.firstRun)
  show($('#cancel'), !state.firstRun)
  show($('#quit'), !state.firstRun)
  if (!state.unlocked) {
    show($('#lock'), true)
    $('#pin').focus()
    return
  }
  await fill()
}

async function fill() {
  const c = state.config
  show($('#lock'), false)
  show($('#settings'), true)
  $('#serverUrl').value = c.serverUrl
  const radio = document.querySelector(`input[name=screen][value="${c.screen}"]`)
  if (radio) radio.checked = true
  $('#kioskLock').checked = c.kioskLock
  $('#autoStart').checked = c.autoStart
  $('#customerDisplay').checked = c.customerDisplay
  const printers = await api.printers().catch(() => [])
  for (const box of document.querySelectorAll('.printer')) {
    const which = box.dataset.which
    const target = which === 'kitchen' ? c.kitchenPrinter : c.receiptPrinter
    const names = $('.name', box)
    names.innerHTML = printers.length ? '' : '<option value="">No printers installed</option>'
    for (const p of printers) names.append(new Option(`${p.displayName}${p.isDefault ? ' (default)' : ''}`, p.name))
    $('.kind', box).value = target.kind
    if (target.kind === 'network') { $('.host', box).value = target.host; $('.port', box).value = target.port || 9100 }
    if (target.kind === 'system') names.value = target.name
    $('.kind', box).addEventListener('change', () => syncPrinter(box))
    syncPrinter(box)
  }
  for (const r of document.querySelectorAll('input[name=screen]')) r.addEventListener('change', syncScreen)
  syncScreen()
  if (!c.serverUrl) $('#serverUrl').focus()
}

function syncPrinter(box) {
  const kind = $('.kind', box).value
  show($('.host', box), kind === 'network')
  show($('.port', box), kind === 'network')
  show($('.name', box), kind === 'system')
  for (const b of box.querySelectorAll('.row.small button')) b.disabled = kind === 'none'
}
function syncScreen() {
  const screen = document.querySelector('input[name=screen]:checked')?.value
  show($('#customerDisplayRow'), screen === 'pos')
}

function readTarget(box) {
  const kind = $('.kind', box).value
  if (kind === 'network') return { kind, host: $('.host', box).value.trim(), port: Number($('.port', box).value) || 9100 }
  if (kind === 'system') return { kind, name: $('.name', box).value }
  return { kind: 'none' }
}
const box = (which) => document.querySelector(`.printer[data-which="${which}"]`)
const message = (el, text, isError = false) => { el.textContent = text; el.className = isError ? 'error' : 'muted' }
const errorText = (e) => String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

$('#lock-form').addEventListener('submit', async (e) => {
  e.preventDefault()
  if (await api.unlock($('#pin').value)) {
    state = await api.get()
    await fill()
  } else {
    message($('#lock-error'), 'Wrong PIN', true)
    $('#pin').select()
  }
})

$('#settings').addEventListener('submit', async (e) => {
  e.preventDefault()
  message($('#error'), '')
  try {
    await api.save({
      serverUrl: $('#serverUrl').value,
      screen: document.querySelector('input[name=screen]:checked')?.value ?? 'pos',
      kioskLock: $('#kioskLock').checked,
      autoStart: $('#autoStart').checked,
      customerDisplay: $('#customerDisplay').checked,
      receiptPrinter: readTarget(box('receipt')),
      kitchenPrinter: readTarget(box('kitchen')),
      ...($('#newPin').value ? { newPin: $('#newPin').value } : {}),
    })
  } catch (err) {
    message($('#error'), errorText(err), true)
  }
})

for (const which of ['receipt', 'kitchen']) {
  $('.test', box(which)).addEventListener('click', async () => {
    message($('#print-result'), 'Printing…')
    try {
      await api.testPrint(which, readTarget(box(which)))
      message($('#print-result'), 'Test page sent.')
    } catch (err) {
      message($('#print-result'), errorText(err), true)
    }
  })
}
$('.drawer', box('receipt')).addEventListener('click', async () => {
  try {
    await api.testDrawer(readTarget(box('receipt')))
    message($('#print-result'), 'Drawer pulse sent.')
  } catch (err) {
    message($('#print-result'), errorText(err), true)
  }
})

$('#cancel').addEventListener('click', () => api.close())
$('#lock-cancel').addEventListener('click', () => api.close())
$('#quit').addEventListener('click', () => api.quit())

void start()
