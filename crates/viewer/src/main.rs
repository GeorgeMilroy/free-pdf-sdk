//! Free PDF SDK viewer: pdfcraft's `PdfCraftApp` in a browser canvas, driven by the host page
//! over the postMessage RPC protocol in `fps_core::protocol`. One viewer per iframe.

#[cfg(target_arch = "wasm32")]
mod branding;
#[cfg(target_arch = "wasm32")]
mod bridge;
#[cfg(target_arch = "wasm32")]
mod host;

#[cfg(target_arch = "wasm32")]
fn main() {
    use std::sync::Arc;

    use eframe::wasm_bindgen::JsCast;
    use pdfcraft_ui_egui::{AppServices, PdfCraftApp};

    let bridge = match bridge::Bridge::new() {
        Ok(b) => b,
        Err(e) => {
            web_sys::console::error_1(&format!("Free PDF SDK: {e}").into());
            return;
        }
    };
    // The brand first: pdfcraft keeps its settings in the browser's storage under the brand's key.
    branding::install();
    let options = eframe::WebOptions { renderer: eframe::Renderer::Glow, ..Default::default() };
    wasm_bindgen_futures::spawn_local(async move {
        let Some(canvas) = web_sys::window()
            .and_then(|w| w.document())
            .and_then(|d| d.get_element_by_id("fps-canvas"))
            .and_then(|e| e.dyn_into::<web_sys::HtmlCanvasElement>().ok())
        else {
            bridge::report_start_failure("the viewer page has no canvas");
            return;
        };
        let started = eframe::WebRunner::new()
            .start(
                canvas,
                options,
                Box::new(move |cc| {
                    // As pdfcraft's own web build starts (apps/pdfcraft-web): its settings, the framework runtime on
                    // the canvas's context, and a host over the browser's files. The documents come from the host
                    // page over the bridge, not from the URL or the page's own messages.
                    let settings = pdfcraft_ui_egui::settings::open();
                    install_runtime(cc, startup_lang(settings.get().behavior.language.as_deref()))?;
                    let ctx = cc.egui_ctx.clone();
                    let wake = craft::host::Wake::new(move || ctx.request_repaint());
                    let (intake, _opens) = craft::platform::open::FileIntake::new(wake.clone());
                    // Picks read the browser's files (a picture to insert, form data to import); the Save button
                    // hands the document to the host page instead (`host::Viewer`).
                    let files = craft::platform::browser_files::BrowserFiles::new(move || wake.wake());
                    let app_host = craft::host::Host::builder(pdfcraft_ui_egui::APP_INFO)
                        .files(Arc::new(files))
                        .i18n(pdfcraft_ui_egui::i18n::host_catalogs())
                        .build();
                    let mut app = PdfCraftApp::with_host(Arc::new(app_host), AppServices::system(&cc.egui_ctx, intake));
                    app.session = std::mem::take(&mut app.session).with_wall_clock(
                        || (js_sys::Date::now() / 1000.0).floor() as i64,
                        // JavaScript reports minutes west of UTC; the session uses seconds east.
                        || (-js_sys::Date::new_0().get_timezone_offset() * 60.0) as i64,
                    );
                    app.apply_settings(settings.get());
                    app.attach_settings(settings);
                    let inbox: bridge::Inbox = std::rc::Rc::default();
                    bridge.listen(std::rc::Rc::clone(&inbox), cc.egui_ctx.clone());
                    let viewer = host::Viewer::new(app, bridge.clone(), inbox, cc.egui_ctx.clone());
                    bridge.hello();
                    Ok(Box::new(viewer))
                }),
            )
            .await;
        if let Err(e) = started {
            web_sys::console::error_1(&e);
            bridge::report_start_failure(&e.as_string().unwrap_or_else(|| format!("the viewer could not start: {e:?}")));
        }
    });
}

/// The language the interface starts in: the saved preference, else the browser's (the host's `locale` and
/// `setLocale` choose one later).
#[cfg(target_arch = "wasm32")]
fn startup_lang(saved: Option<&str>) -> pdfcraft_ui_egui::i18n::Lang {
    use pdfcraft_ui_egui::i18n::{AUTO, Lang, normalize_pref};
    Lang::from_pref(saved.and_then(normalize_pref).unwrap_or(AUTO))
}

/// Installs the framework runtime on eframe's context with the interface fonts of `lang`, once, before the app is
/// built. The browser draws the frame and opens no OS windows.
#[cfg(target_arch = "wasm32")]
fn install_runtime(cc: &eframe::CreationContext<'_>, lang: pdfcraft_ui_egui::i18n::Lang) -> Result<(), String> {
    use craft::host::target::ShellInfo;
    use craft::ui::InstallSpec;
    let ctx = cc.egui_ctx.clone();
    let system = craft::ui::runtime::env::SystemReader::start(move || ctx.request_repaint());
    let spec = InstallSpec::new(ShellInfo::default(), std::sync::Arc::new(craft::window::system::SystemWindows)).system(system);
    craft::ui::shell::embed::install(&cc.egui_ctx, spec, &pdfcraft_ui_egui::fonts::ui_fonts(lang))
        .map(drop)
        .map_err(|error| format!("the runtime could not be installed: {error}"))
}

#[cfg(not(target_arch = "wasm32"))]
fn main() {
    eprintln!("fps-viewer {} targets wasm32: build it with scripts/build.ps1", fps_core::SDK_VERSION);
}
