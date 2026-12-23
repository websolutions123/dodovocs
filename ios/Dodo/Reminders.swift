import UserNotifications

/// Lokale Erinnerungen: kein Server nötig, iOS stellt sie zur geplanten Zeit zu.
enum Reminders {
    static func requestPermission(_ done: @escaping (Bool) -> Void) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            DispatchQueue.main.async { done(granted) }
        }
    }

    static func isAuthorized(_ done: @escaping (Bool) -> Void) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let ok = settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional
            DispatchQueue.main.async { done(ok) }
        }
    }

    /// `items`: für jeden der nächsten Tage der Zeitpunkt der Erinnerung (`at`, ms seit 1970)
    /// und wie viele Wörter dann fällig sind (`count`). Tage ohne fällige Wörter bleiben still.
    static func schedule(_ items: [[String: Any]], badge: Int) {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else { return }
            center.removeAllPendingNotificationRequests()
            center.setBadgeCount(badge)

            for (index, item) in items.enumerated() {
                guard let at = (item["at"] as? NSNumber)?.doubleValue,
                      let count = (item["count"] as? NSNumber)?.intValue, count > 0 else { continue }
                let date = Date(timeIntervalSince1970: at / 1000)
                guard date > Date() else { continue }

                let content = UNMutableNotificationContent()
                content.title = "Dodo wartet auf dich 🦤"
                content.body = count == 1
                    ? "1 Wort ist fällig. Das schaffst du in 30 Sekunden!"
                    : "\(count) Wörter sind fällig. Los geht's!"
                content.sound = .default
                content.badge = NSNumber(value: count)

                let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date)
                let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
                center.add(UNNotificationRequest(identifier: "dodo-\(index)", content: content, trigger: trigger))
            }
        }
    }
}
