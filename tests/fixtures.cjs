// Minimal, invented HTML for exercising input forwarding offline. No game assets,
// network calls, real credentials, account state or battle mechanics.
const marker = (tint) =>
  '<img width="44" height="44" alt="Sample" src="data:image/svg+xml,' +
  encodeURIComponent(
    '<svg width="44" height="44" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="38" height="38" rx="8" fill="' +
      tint +
      '"/></svg>',
  ) +
  '">';
const members = ["Charmander", "Pidgey", "Shadow Weedle"];
const team = `<h3>Select a Pokémon to battle</h3>
  ${members.map((n, i) => `<div class="card ${i === 0 ? "selected" : ""}" onclick="document.querySelectorAll('.card').forEach(e=>e.classList.remove('selected'));this.classList.add('selected')">${marker(["#ff8a4f", "#63cfff", "#9981ff"][i])}<a href="#">${n}</a> ${i === 1 ? "♀" : "♂"}<br>Level: ${[31, 7, 6][i]}<br>HP: ${[124, 28, 24][i]}</div>`).join("")}
  <h3>Wild Bunnelby ♀</h3><div class="opponent_pokemon">${marker("#59ef78")}<a href="#">Bunnelby</a> ♀<br>Level: 6<br>HP: 24</div>
  <input type="submit" value="Continue" onclick="advance('attack')">`;
const stats = `<div id="battleTopStats"><h4>Bunnelby ♀</h4>Lvl: 6 · HP: 24</div><div id="battleBottomStats"><h4>Pidgey ♀</h4>Lvl: 7 · HP: 28</div>`;
const attack = `<h3>Select an Attack</h3>${stats}
  <div id="attackSelection">
  ${["Tackle", "Gust", "Sand Attack", "Quick Attack"].map((n, i) => `<label><input type="radio" name="attack" style="display:none" ${i === 0 ? "checked" : ""}>${n}</label>`).join("")}
  <input type="submit" value="Attack!" onclick="advance('turn')"></div>
  <div id="itemView"><h3>Or Use an Item</h3>
  <label><input type="radio" name="item" hidden>${marker("#fa69c2")}Potion × 10</label>
  <label><input type="radio" name="item" hidden>Poké Ball × 10</label>
  <label><input type="radio" name="item" hidden disabled>Great Ball × 0</label>
  <input type="submit" value="Use Item" onclick="document.title='Item submitted'"></div>`;
const turn = `${stats}<p>Your Pidgey used Gust.</p><p>The wild opponent fainted.</p><button onclick="advance('result')">Continue</button>`;
const result = `<h2>You won the battle!</h2><h3>Your team beat Wild Bunnelby</h3><a href="/map/live">Return to the Map</a><a href="/team/">View / Modify Team</a><h4>Pidgey</h4><p>Experience awarded.</p>`;
function fixture(url, verification = false) {
  const route = new URL(url).pathname;
  const pages = {
    "/login/": `<form id="loginForm" method="post" action="/login-auth/" onsubmit="event.preventDefault();location='/dashboard/'"><div>Website title</div><label>Username <input type="text" required id="myusername" name="myusername"></label><label>Password <input type="password" required id="mypassword" name="mypassword"></label>${verification ? '<div class="g-recaptcha"><iframe src="about:blank#recaptcha" title="Verification fixture" style="background:#fff;width:302px;height:78px"></iframe></div>' : ""}<input type="submit" name="submit" id="submit" value="Log in"></form><form id="signupForm"><input type="password" name="pass"><div class="g-recaptcha"></div></form>
      <template id="idleCaptcha">
        <div style="visibility:hidden;position:absolute;top:-10000px">
          <iframe src="about:blank#recaptcha" title="recaptcha challenge expires in two minutes"></iframe>
        </div>
      </template>`,
    "/dashboard/":
      '<div id="userLink">Offline user</div><h2>Dashboard</h2><h3>Daily challenge</h3><p>Win 5 battles</p><a href="/map/live">Explore</a>',
    "/map/live":
      '<canvas width="960" height="540"></canvas><script>window.onkeydown = e=>{if(e.code==="Space")location="/wildbattle/";if(e.key==="ArrowLeft")document.title="Left"}</script>',
    "/wildbattle/": `<div id="ajax">${team}</div><script>window.originals=Array.from(document.images)</script><div id="mainLoad" hidden>Loading…</div><script>
      const fragments=${JSON.stringify({ attack, turn, result })}
      function advance(step){const el=document.querySelector('#ajax'); document.getElementById('mainLoad').hidden=false;setTimeout(()=>{el.innerHTML=fragments[step];document.getElementById('mainLoad').hidden=true},210)}
    </script>`,
    "/team/":
      '<h2>Manage Your Pokémon Team</h2><a href="/change-team/">Change Team</a>' +
      members
        .map(
          (name) =>
            `<h4>${name}</h4><a href="#" title="Evolve Pokémon"></a><a href="#" title="Edit Pokémon"></a>`,
        )
        .join(""),
    "/inventory/":
      '<h2>Inventory</h2><input name="token" type="hidden" value="PRIVATE"><label>Search items <input type="search"></label><select aria-label="Pocket"><option>All</option><option>Balls</option><option>Stones</option></select><button onclick="document.title=\'Filter\'">Apply filters</button>',
    "/pokedex/": `<h2>Archive</h2><p>${marker("#ff8a4f")}Sample entry</p>`,
    "/gyms/":
      '<h2>Gym battles</h2><a href="#">Indigo</a><a href="#">Johto</a><a href="/battle-gym/Brock">Brock</a>',
  };
  return (
    '<!doctype html><html><head><meta charset="utf-8"><title>Fixture</title></head><body><nav>OLD NAV</nav><main id="content">' +
    (pages[route] || "<p>Unavailable</p>") +
    "</main></body></html>"
  );
}
module.exports = fixture;
