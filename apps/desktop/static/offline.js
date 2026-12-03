// Shown when the Smart POS server cannot be reached. Retries every 10 seconds; the app opens the screen again on success.
const params = new URLSearchParams(location.search)
const target = params.get('url') || ''
document.getElementById('url').textContent = target ? new URL(target).host : 'the server'
document.getElementById('error').textContent = params.get('error') || ''

let left = 10
const retry = () => { if (/^https?:\/\//.test(target)) location.href = target }
document.getElementById('retry').addEventListener('click', retry)
setInterval(() => {
  left -= 1
  document.getElementById('count').textContent = String(Math.max(left, 0))
  if (left <= 0) retry()
}, 1000)
