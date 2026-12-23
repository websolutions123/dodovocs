import SwiftUI

@main
struct DodoApp: App {
    var body: some Scene {
        WindowGroup {
            WebView()
                .ignoresSafeArea()
                .background(Color(red: 1, green: 0.973, blue: 0.933))
        }
    }
}
