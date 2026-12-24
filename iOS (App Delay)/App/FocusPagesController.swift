//
//  FocusPagesController.swift
//  The Websites/Apps switch at the top of the screen, with its page below.
//

import UIKit

@available(iOS 26.5, *)
final class FocusPagesController: UIViewController {
    enum Page: Int { case websites, apps }

    private let pages: [UIViewController]
    private let pageSwitch = UISegmentedControl(items: ["Websites", "Apps"])

    init(websites: UIViewController, apps: UIViewController) {
        pages = [websites, apps]
        super.init(nibName: nil, bundle: nil)
        // The setup page is light only, so both pages are.
        overrideUserInterfaceStyle = .light
    }

    required init?(coder: NSCoder) { fatalError("Not used from a storyboard") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.insertSubview(FocusCanvas(frame: view.bounds), at: 0)
        pageSwitch.selectedSegmentTintColor = FocusColor.green
        pageSwitch.setTitleTextAttributes([.font: FocusFont.uiText(17), .foregroundColor: FocusColor.ink], for: .normal)
        pageSwitch.setTitleTextAttributes([.font: FocusFont.uiText(17), .foregroundColor: UIColor.white], for: .selected)
        pageSwitch.addAction(UIAction { [weak self] _ in self?.showSelectedPage() }, for: .valueChanged)
        pageSwitch.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(pageSwitch)

        let fullWidth = pageSwitch.widthAnchor.constraint(equalTo: view.safeAreaLayoutGuide.widthAnchor, constant: -32)
        fullWidth.priority = .defaultHigh
        NSLayoutConstraint.activate([
            pageSwitch.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 8),
            pageSwitch.centerXAnchor.constraint(equalTo: view.safeAreaLayoutGuide.centerXAnchor),
            pageSwitch.heightAnchor.constraint(equalToConstant: 44),
            pageSwitch.widthAnchor.constraint(lessThanOrEqualToConstant: 480),
            fullWidth,
        ])
        for page in pages {
            addChild(page)
            // One background for both pages, so it stays put when you switch.
            page.view.backgroundColor = .clear
            page.view.subviews.first { $0 is FocusCanvas }?.isHidden = true
            page.view.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(page.view)
            NSLayoutConstraint.activate([
                page.view.topAnchor.constraint(equalTo: pageSwitch.bottomAnchor, constant: 8),
                page.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
                page.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
                page.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            ])
            page.didMove(toParent: self)
        }
        select(.websites)
    }

    func select(_ page: Page) {
        loadViewIfNeeded()
        pageSwitch.selectedSegmentIndex = page.rawValue
        showSelectedPage()
    }

    private func showSelectedPage() {
        view.endEditing(true)
        for (index, page) in pages.enumerated() { page.view.isHidden = index != pageSwitch.selectedSegmentIndex }
    }
}
