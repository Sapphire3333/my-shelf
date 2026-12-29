/* An add-on's page inside My Shelf (index.html, ADD-ONS). Its steps back are
   kept here, not in the browser's history: My Shelf holds one step for the
   whole add-on and asks __addonBack() when Back is pressed. On its own in a
   tab the page keeps the browser's history as it is. */
(function () {
  if (window.top === window) return;
  document.documentElement.setAttribute("data-inshelf", "1");
  var steps = [null], h = window.history;
  try {
    h.pushState = function (s) { steps.push(s); if (steps.length > 60) steps.splice(1, 1); };
    h.replaceState = function (s) { steps[steps.length - 1] = s; };
  } catch (e) { return; }
  window.__addonBack = function () {
    /* a page that knows best what Back means there says so, true for "I did something", and its word is
       the last: walking back over every screen ever opened took a dozen presses to leave */
    if (window.__addonOwnBack) return !!window.__addonOwnBack();
    if (steps.length < 2) return false;
    steps.pop();
    window.dispatchEvent(new PopStateEvent("popstate", { state: steps[steps.length - 1] }));
    return true;
  };
})();
