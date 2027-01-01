// Isolated main frame. Only the exact first-party sign-in form can interact
// with the main process password manager. No bridge to the page or shell.
(() => {
  const { ipcRenderer } = require("electron");
  if (
    window !== window.top ||
    !["https://www.pokemon-vortex.com", "https://pokemon-vortex.com"].includes(
      location.origin,
    )
  )
    return;

  window.addEventListener("offline", () => {
    if (!navigator.onLine) ipcRenderer.send("network-lost");
  });
  const challenge = [
    ".g-recaptcha",
    ".h-captcha",
    ".cf-turnstile",
    "#challenge-form",
    'iframe[src*="recaptcha"]',
    'iframe[src*="hcaptcha"]',
    'iframe[src*="challenges.cloudflare.com"]',
    'input[name*="captcha" i]:not([type=hidden])',
  ].join(",");
  const errors = [
    '[role="alert"]',
    ".error",
    "#error",
    ".login-error",
    ".alert-danger",
    ".error-message",
    ".alert-error",
    ".alert-warning",
    ".warning",
    "#warning",
    ".validation-error",
  ]
    .map((selector) => selector + ":not(:empty)")
    .join(",");
  let active = false,
    previousUsername;
  const marks = new Map();
  const origin = "https://www.pokemon-vortex.com";
  let signedIn = false,
    tried = false,
    off = false,
    enabled = false,
    edited = false,
    warned = false,
    saved = false;

  ipcRenderer.on("signin-off", () => {
    off = true;
    enabled = false;
    document.documentElement?.classList.remove("vc-remember");
  });

  // The public home page also contains a separate registration challenge.
  const inLogin = (el) => !el.closest("#signupForm") && visible(el);
  // A provider can append a hidden popup iframe to <body>, outside signupForm.
  // Keep the provider's own visibility rules. The relaxed visibility check used
  // for already-skinned form fields must never classify these popup frames.
  function verificationNodes(form) {
    const nodes = [];
    if (!form) return nodes;
    for (const el of document.querySelectorAll(challenge)) {
      if (el.closest("#signupForm") || el.contains(form)) continue;
      const owner = el.form || el.closest("form");
      if (owner && owner !== form && owner.id !== "challenge-form") continue;
      if (nodes.some(({ node }) => node.contains(el))) continue;
      nodes.push({ node: el, inline: owner === form || form.contains(el) });
    }
    return nodes;
  }

  function isPresented(el) {
    if (el.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
    if (
      !el.checkVisibility({
        visibilityProperty: true,
        opacityProperty: true,
        contentVisibilityAuto: true,
      })
    )
      return false;
    const box = el.getBoundingClientRect();
    return (
      box.width > 2 &&
      box.height > 2 &&
      box.right > 0 &&
      box.bottom > 0 &&
      box.left < innerWidth &&
      box.top < innerHeight
    );
  }

  function hasChallenge(form, includePending = true) {
    return verificationNodes(form).some(({ node, inline }) => {
      // A form-owned verification can still be initializing. Keep automatic
      // sign-in paused for that form, and leave the actual check to the user.
      if (inline && includePending) return true;
      return (
        isPresented(node) ||
        [...node.querySelectorAll("iframe")].some(isPresented)
      );
    });
  }
  const hasError = () => [...document.querySelectorAll(errors)].some(inLogin);

  function confirmSession() {
    if (signedIn || location.origin !== origin) return;
    const evidence = document.querySelectorAll(
      '#userLink, a[href="/logout/"], a[href="/logout"], a[href="https://www.pokemon-vortex.com/logout/"]',
    );
    if (
      [...evidence].some((el) =>
        el.checkVisibility({ visibilityProperty: true }),
      )
    ) {
      signedIn = true;
      ipcRenderer.send("signed-in");
    }
  }

  function eligible({ form, username, password, submit }) {
    return (
      !off &&
      active &&
      [origin + "/login/", origin + "/login", origin + "/"].includes(
        location.href,
      ) &&
      form.isConnected &&
      document.querySelector("form#loginForm") === form &&
      form.method === "post" &&
      form.action === origin + "/login-auth/" &&
      !form.noValidate &&
      (!form.target || form.target === "_self") &&
      !document.querySelector("base[target]") &&
      !submit.matches(
        "[formaction],[formmethod],[formtarget],[formenctype],[formnovalidate]",
      ) &&
      username.matches('input#myusername[name="myusername"]') &&
      username.type === "text" &&
      password.matches(
        'input#mypassword[name="mypassword"][type="password"]',
      ) &&
      submit.matches('input#submit[name="submit"][type="submit"]') &&
      [username, password, submit].every(
        (el) =>
          form.contains(el) &&
          el.form === form &&
          !el.matches(":disabled,[readonly]") &&
          el.checkVisibility({ visibilityProperty: true }),
      ) &&
      !hasChallenge(form)
    );
  }

  async function remember(controls) {
    if (tried || !eligible(controls)) return;
    tried = true;
    const { form, username, password, submit } = controls;
    let gesture = false;
    form.addEventListener(
      "input",
      (e) => {
        if (e.target === username || e.target === password) edited = true;
      },
      true,
    );
    // A script can also call requestSubmit(). Require a real gesture in this
    // task in addition to a trusted submit. Never capture an automatic login.
    function authorize(e) {
      if (
        !e.isTrusted ||
        (e.target !== submit && e.target !== username && e.target !== password)
      )
        return;
      edited = true;
      if (e.type === "click" ? e.target !== submit : e.key !== "Enter") return;
      gesture = true;
      setTimeout(() => {
        gesture = false;
      }, 0);
    }
    form.addEventListener("click", authorize, true);
    form.addEventListener("keydown", authorize, true);
    form.addEventListener(
      "submit",
      (e) => {
        if (
          !gesture ||
          !e.isTrusted ||
          e.submitter !== submit ||
          e.target !== form ||
          !enabled ||
          saved ||
          !eligible(controls) ||
          !form.matches(":valid") ||
          !username.value ||
          !password.value
        )
          return;
        saved = true;
        ipcRenderer.send("signin-save", {
          username: username.value,
          password: password.value,
        });
      },
      true,
    );

    const result = await ipcRenderer.invoke("signin-load").catch(() => null);
    if (!result?.enabled || !eligible(controls)) return;
    enabled = true;
    document.documentElement.classList.add("vc-remember");
    const account = result.account;
    if (
      !account ||
      edited ||
      warned ||
      hasError() ||
      username.value ||
      password.value ||
      typeof account.username !== "string" ||
      typeof account.password !== "string" ||
      !account.username ||
      !account.password
    )
      return;
    username.value = account.username;
    password.value = account.password;
    if (
      form.matches(":valid") &&
      username.value === account.username &&
      password.value === account.password
    ) {
      HTMLFormElement.prototype.requestSubmit.call(form, submit);
    } else {
      username.value = "";
      password.value = "";
    }
  }

  function visible(el) {
    if (
      el.closest(
        '[hidden], [inert], .hidden, .is-hidden, .d-none, [style*="display:none" i], [style*="display: none" i]',
      )
    )
      return false;
    // After the skin is installed other elements are hidden by design.
    return active || el.checkVisibility({ visibilityProperty: true });
  }

  function fields(password) {
    const form = password?.form;
    if (!form || !form.contains(password)) return;
    const one = (selector) =>
      [...form.querySelectorAll(selector)].find(visible);
    const username =
      one(
        'input[name="myusername"], input[autocomplete="username"], input[name="username"]',
      ) ||
      (/^\/login\/?$/i.test(location.pathname) &&
        one("input[type=text], input[type=email], input:not([type])"));
    const submit = one(
      "input[type=submit], button[type=submit], button:not([type])",
    );
    if (
      !username ||
      !["text", "email"].includes(username.type) ||
      !submit ||
      form.querySelectorAll('input[type="password"]').length !== 1 ||
      [username, submit].some((el) => el.form !== form) ||
      [...form.querySelectorAll(":required")].some(
        (el) =>
          el !== username &&
          el !== password &&
          !el.closest(challenge) &&
          visible(el),
      )
    )
      return;
    return { form, username, password, submit };
  }

  function update() {
    const root = document.documentElement;
    const password =
      [...document.querySelectorAll('#loginForm input[type="password"]')].find(
        inLogin,
      ) ||
      [...document.querySelectorAll('input[type="password"]')].find((el) => {
        // The signed-in map also has account settings with password fields.
        // Keep them on the site and outside all sign-in handling.
        if (
          /^\/map\/live\/?$/.test(location.pathname) &&
          el.closest("#sidebar #optionsTabContent form#changePass") &&
          !el.closest("#loginForm")
        )
          return false;
        return inLogin(el);
      });
    const show = !!password;
    if (!active && !show) return confirmSession();

    const next = new Map();
    const error = show && hasError();
    const controls = show && fields(password);
    if (controls) {
      for (const [name, el] of Object.entries(controls)) {
        next.set(el, "vc-" + name);
        for (
          let p = el.parentElement;
          p && p !== document.body && !next.has(p);
          p = p.parentElement
        )
          next.set(p, "vc-auth-path");
      }
      // Leave the original verification controls in place. In particular, do
      // not move or clone an iframe, which would reset its browsing context.
      for (const { node, inline } of verificationNodes(controls.form)) {
        next.set(node, inline ? "vc-check" : "vc-check-layer");
        for (
          let p = node.parentElement;
          p && p !== document.body && !next.has(p);
          p = p.parentElement
        )
          next.set(p, "vc-check-path");
      }
    }

    for (const [el, cls] of marks)
      if (next.get(el) !== cls) el.classList.remove(cls);
    marks.clear();
    for (const [el, cls] of next) {
      if (!el.classList.contains(cls)) el.classList.add(cls);
      marks.set(el, cls);
    }
    // Keep a solid backdrop until main has hidden the view and removed the
    // stylesheet. A login can be replaced in place without a page navigation.
    root.classList.toggle("vc-auth-leaving", !show);
    root.classList.toggle("vc-auth", show);
    const blocked = controls && hasChallenge(controls.form, false);
    if (blocked || error) warned = true;
    root.classList.toggle("vc-verification", !!blocked);
    root.classList.toggle("vc-unavailable", show && !controls);
    root.classList.toggle("vc-auth-error", !!controls && error);
    if (show !== active) {
      active = show;
      if (active) signedIn = false;
      ipcRenderer.send("auth", active);
    }
    if (controls && previousUsername !== controls.username)
      controls.username.focus({ preventScroll: true });
    previousUsername = controls?.username;
    root.classList.toggle(
      "vc-remember",
      !!controls && enabled && eligible(controls),
    );
    if (controls) void remember(controls);
    if (!show) confirmSession();
  }

  window.addEventListener(
    "DOMContentLoaded",
    () => {
      const observer = new MutationObserver(update);
      update();
      observer.observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: [
          "class",
          "hidden",
          "style",
          "type",
          "inert",
          "aria-hidden",
          "src",
          "form",
          "width",
          "height",
        ],
      });
      window.addEventListener("popstate", update);
      window.addEventListener("resize", update);
      document.addEventListener(
        "load",
        (e) => {
          if (e.target instanceof HTMLIFrameElement) update();
        },
        true,
      );
      document.addEventListener(
        "transitionend",
        (e) => {
          if (e.target.closest?.(".vc-check-layer,.vc-check-path")) update();
        },
        true,
      );
    },
    { once: true },
  );
})();
