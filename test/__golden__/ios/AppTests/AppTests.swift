import Foundation
import Testing
@testable import TrailNotes

struct AppConfigTests {
    @Test func missingKeyIsNil() {
        #expect(AppConfig.value("OAKEN_KEY_THAT_DOES_NOT_EXIST") == nil)
    }

    @Test func bundleVersionIsSet() throws {
        let version = try #require(AppConfig.value("CFBundleShortVersionString"))
        #expect(!version.isEmpty)
    }
}
