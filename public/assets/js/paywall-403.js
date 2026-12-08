/**
 * 403 落点（S25）：account.js 只负责画付费墙，本站负责把两个错误码接到它上面。
 * 不另造一套 UI —— 仍然调用 solar 同款的 `VRAccount.showPaywall(box)`。
 *
 * 只拦 403 且响应体带 QUOTA_BLOCKED / UNLOCK_REQUIRED 的请求，其余响应原样返回；
 * 两个码的文案分开：额度用完讲"升级"，未解锁讲"解锁这一份（单价）"。
 */
(function (global) {
  'use strict';
  if (global.__VR_PAYWALL_403_WIRED__ === true) return;
  global.__VR_PAYWALL_403_WIRED__ = true;
  if (typeof global.fetch !== 'function') return;

  var nativeFetch = global.fetch;

  function box() {
    return document.getElementById('paywall')
      || document.getElementById('result-status')
      || document.getElementById('result')
      || document.getElementById('error-banner');
  }

  function reason(code, env) {
    var offer = env && env.data && env.data.offer;
    var price = offer && offer.price_cents ? ' — $' + (offer.price_cents / 100).toFixed(2) : '';
    return code === 'UNLOCK_REQUIRED'
      ? 'Unlock this item' + price
      : 'Daily limit reached — upgrade to keep going';
  }

  function paint(code, env) {
    var account = global.VRAccount || global.SolarAccount;
    var target = box();
    if (!account || typeof account.showPaywall !== 'function' || !target) return;
    account.showPaywall(target);
    var card = target.querySelector('.paywall');
    if (!card) return;
    card.setAttribute('aria-label', reason(code, env));
    var line = document.createElement('p');
    line.className = 'paywall-reason';
    line.textContent = reason(code, env);
    card.insertBefore(line, card.firstChild);
  }

  global.fetch = function () {
    return nativeFetch.apply(global, arguments).then(function (resp) {
      if (resp && resp.status === 403 && typeof resp.clone === 'function') {
        resp.clone().json().then(function (env) {
          var code = env && typeof env.code === 'string' ? env.code : '';
          if (code === 'QUOTA_BLOCKED' || code === 'UNLOCK_REQUIRED') paint(code, env);
        }).catch(function () { /* 非 JSON 的 403 不画付费墙 */ });
      }
      return resp;
    });
  };
})(window);
