import XCTest

final class SettingsSectionTests: XCTestCase {
    func testTheReconnectLinkOfARevokedGoogleAccountOpensGoogleAccounts() {
        XCTAssertEqual(SettingsSection(link: URL(string: "nuo://settings/google")!), .google)
    }

    func testTheConnectorsLinkOpensConnectors() {
        XCTAssertEqual(SettingsSection(link: URL(string: "nuo://settings/connectors")!), .connectors)
    }

    func testSettingsWithoutASectionOpensNoScreenInside() {
        XCTAssertNil(SettingsSection(link: URL(string: "nuo://settings")!))
    }

    func testAnUnknownSectionIsIgnored() {
        XCTAssertNil(SettingsSection(link: URL(string: "nuo://settings/notion")!))
    }

    func testAWebPageOfTheSameNameIsNotASettingsLink() {
        XCTAssertNil(SettingsSection(link: URL(string: "https://myaccount.google.com/settings/google")!))
        XCTAssertNil(SettingsSection(link: URL(string: "nuo://docs/google")!))
    }
}
