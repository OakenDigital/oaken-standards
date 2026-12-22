import SwiftUI

struct ContentView: View {
    var body: some View {
        NavigationStack {
            ContentUnavailableView(
                "Welcome",
                systemImage: "sparkles",
                description: Text("Your first screen goes here.")
            )
            .accessibilityIdentifier("home")
            .navigationTitle("Trail Notes")
        }
    }
}

#Preview {
    ContentView()
}
