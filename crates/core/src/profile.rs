//! pdfcraft ids hidden in every configuration: what makes no sense in a viewer embedded in a
//! page. Opening, creating and comparing files, tabs and update checks are pdfcraft's `app`
//! feature, which the SDK never turns on; these are listed too, so they stay hidden even if a
//! pdfcraft update moves one of them.
//!
//! Also hidden: what pdfcraft can't finish in the browser (attaching a file, and signing or
//! certifying with a digital ID).

/// Hidden in every configuration.
pub const ALWAYS_HIDDEN: &[&str] = &[
    "help.check_updates",
    "help.discord",
    "help.app_page",
    "help.github",
    "help.website",
    "file.open",
    "file.open_recent",
    "file.pin_folder",
    "file.close",
    "file.close_all",
    "file.revert",
    "create.blank",
    "group:create",
    "group:combine",
    "group:compare",
    // Attaching a file needs a native file picker: on the web pdfcraft only says it isn't available.
    "edit.attach",
    // Signing and certifying with a digital ID can't finish in the browser: a new digital ID can't be made (RSA keys aren't
    // supported there) or kept (there is no folder for it), an ID file is read from a path the browser doesn't give, and
    // the signed copy is written to a file path the browser doesn't have. Hiding `sign.digital` also takes away an empty
    // signature field's Sign tab and the signatures panel's Sign this field…, and signature fields stop taking clicks, as
    // in modes without the feature; the Use a certificate tool group goes too. Validating signatures stays.
    "sign.digital",
    "sign.certify",
    "sign.certify_invisible",
    "group:certificate",
];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opening_and_update_checks_are_always_hidden() {
        for id in ["file.open", "help.check_updates", "group:compare", "edit.attach"] {
            assert!(ALWAYS_HIDDEN.contains(&id), "{id}");
        }
        let resolved = crate::features::FeatureConfig { mode: crate::features::Mode::Full, ..Default::default() }.resolve();
        assert!(resolved.hidden.contains("file.open") && !resolved.features.contains("app"));
    }

    #[test]
    fn signing_with_a_digital_id_is_hidden_in_every_mode_and_validating_is_not() {
        use crate::features::{FeatureConfig, Mode};
        use pdfcraft_engine::catalog::{self, Availability};
        // The ids are pdfcraft's: a command or tool group it renamed would show again.
        for id in ["sign.digital", "sign.certify", "sign.certify_invisible"] {
            assert!(pdfcraft_engine::commands::command(id).is_some(), "pdfcraft has no command {id}");
        }
        let Some(group) = catalog::group("certificate") else { panic!("pdfcraft has no Use a certificate tool group") };
        // Every ready tool of Use a certificate but Validate all signatures signs: one pdfcraft adds fails here until it is placed.
        for item in group.sections.iter().flat_map(|s| s.items) {
            if item.availability == Availability::Ready && item.command != "sign.validate" {
                assert!(ALWAYS_HIDDEN.contains(&item.command), "{} is offered", item.command);
            }
        }
        for mode in Mode::ALL {
            let resolved = FeatureConfig { mode, ..FeatureConfig::default() }.resolve();
            for id in ["sign.digital", "sign.certify", "sign.certify_invisible", "group:certificate"] {
                assert!(resolved.hidden.contains(id), "{} offers {id}", mode.key());
            }
            // The signatures panel still validates.
            for id in ["sign.validate", "sign.panel", "panel:signatures"] {
                assert!(!resolved.hidden.contains(id), "{} hides {id}", mode.key());
            }
        }
        // The feature stays in its modes, for trusting and exporting signers' certificates.
        assert!(Mode::Sign.features().contains("digitalSignatures") && Mode::Full.features().contains("digitalSignatures"));
    }
}
