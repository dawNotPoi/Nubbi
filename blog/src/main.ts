import { createSSRApp } from "vue";
import "./styles/global.css";
import App from "./App.vue";
import type { Site } from "./contracts";

const snapshot = document.getElementById("site-data");
if (snapshot?.textContent) {
  const site: Site = JSON.parse(snapshot.textContent);
  createSSRApp(App, { site }).mount("#app");
  snapshot.remove();
}
