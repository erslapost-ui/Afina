// Share Extension de iOS para "Rutina y piel".
// Recibe un enlace y/o texto compartido desde Safari o la app de una tienda,
// lo guarda en el App Group y abre la app, que lo convierte en un producto nuevo.
// Sustituye el ShareViewController.swift que crea Xcode al añadir el target.
// [No verificado en dispositivo: probar en un iPhone real antes de publicar]

import UIKit
import UniformTypeIdentifiers

class ShareViewController: UIViewController {
    // Debe coincidir con capacitor.config.ts -> plugins.CapacitorShareTarget.appGroupId
    let appGroupId = "group.es.rutinaypiel.app"
    // Debe coincidir con CFBundleURLSchemes en App/Info.plist
    let appUrlScheme = "rutinaypiel"

    override func viewDidLoad() {
        super.viewDidLoad()
        Task { await handle() }
    }

    private func handle() async {
        guard let item = extensionContext?.inputItems.first as? NSExtensionItem,
              let attachments = item.attachments else { return finish() }

        var texts: [String] = []
        for provider in attachments {
            if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier),
               let url = try? await provider.loadItem(forTypeIdentifier: UTType.url.identifier) as? URL {
                texts.append(url.absoluteString)
            } else if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier),
                      let text = try? await provider.loadItem(forTypeIdentifier: UTType.plainText.identifier) as? String {
                texts.append(text)
            }
        }
        if let content = item.attributedContentText?.string, !content.isEmpty, !texts.contains(content) {
            texts.append(content)
        }

        let data: [String: Any] = [
            "title": item.attributedTitle?.string ?? "",
            "texts": texts,
            "files": [[String: Any]](),
        ]
        let defaults = UserDefaults(suiteName: appGroupId)
        defaults?.set(data, forKey: "share-target-data")
        defaults?.synchronize()

        if let url = URL(string: "\(appUrlScheme)://share") { openContainingApp(url) }
        finish()
    }

    /// Una extensión no puede llamar a UIApplication.shared directamente:
    /// se busca la aplicación en la cadena de respuesta.
    private func openContainingApp(_ url: URL) {
        var responder: UIResponder? = self
        while let r = responder {
            if let app = r as? UIApplication {
                app.open(url, options: [:], completionHandler: nil)
                return
            }
            responder = r.next
        }
    }

    private func finish() {
        extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
    }
}
