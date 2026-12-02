import AppKit
// stack the status-bar strip over the page capture, write one JPEG
let a = CommandLine.arguments
let top = NSImage(contentsOfFile: a[1])!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let bot = NSImage(contentsOfFile: a[2])!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let w = bot.width, h = top.height + bot.height
let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
ctx.draw(bot, in: CGRect(x: 0, y: 0, width: w, height: bot.height))
ctx.draw(top, in: CGRect(x: 0, y: bot.height, width: w, height: top.height))
let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
try! rep.representation(using: .jpeg, properties: [.compressionFactor: 0.86])!.write(to: URL(fileURLWithPath: a[3]))
print("stacked \(w)x\(h)")
