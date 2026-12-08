import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { store } from "./store";
import { BrowserRouter } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";
import "./MobileApp.css";
import App from "./App";
import { mockOnly, publicFile } from "./deployment";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);

if (mockOnly && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const serviceWorkers = navigator.serviceWorker;
    const hadController = serviceWorkers.controller !== null;
    if (hadController) {
      serviceWorkers.addEventListener("controllerchange", () => window.location.reload(), { once: true });
    }
    serviceWorkers.register(publicFile("service-worker.js"), { updateViaCache: "none" }).catch(console.error);
  });
}
