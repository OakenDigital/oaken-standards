import Foundation

/// Build settings from Config/*.xcconfig, copied into Info.plist by project.yml.
/// Everything here ships in the app bundle and is public.
enum AppConfig {
    /// The value for `key`, or nil when it is missing, empty or was never substituted.
    static func value(_ key: String, in bundle: Bundle = .main) -> String? {
        guard let value = bundle.object(forInfoDictionaryKey: key) as? String else { return nil }
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty || trimmed.hasPrefix("$(") { return nil }
        return trimmed
    }
}
