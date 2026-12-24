//
//  AppDelayMonitor.swift
//  iOS runs this in the background when a session ends.
//

import DeviceActivity

class AppDelayMonitor: DeviceActivityMonitor {

    override func intervalDidStart(for activity: DeviceActivityName) {
        super.intervalDidStart(for: activity)
        AppDelayStore.log("Session ended: shield is back")
        AppDelayStore.reconcile()
    }
}
