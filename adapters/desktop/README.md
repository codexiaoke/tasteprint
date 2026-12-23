# 本机桌面软件截图

用户想参考某个已装的桌面软件、没有给截图，且宿主能截屏或控制窗口时使用。

1. **先问。** 说明截哪个软件、截几张、会不会动鼠标，得到同意再动手。例：
   > “我想打开你电脑上的 Codex 截 2～3 张图（主界面、新对话、设置页），可能会用到鼠标，可以吗？”
2. **只看不改。** 可以切换视图、点开菜单；不输入、不发送、不删除、不改设置。
3. **少打扰。** 能按窗口后台截图，就不切前台、不动鼠标；必须切换时，截完恢复原样。
4. **只存本机。** 截图只放 `~/.tasteprint/references/<编号>/`，不进项目仓库。
5. **说清结果。** 告诉用户截了哪几张。

没有权限或用户不同意时，回到[学参考第 2 节](../../workflows/learn-reference.md#2-获取参考)，用下一种方式。

## macOS 后台静默按窗口截图示例

征得同意后，把「应用进程名」换成目标应用的进程名。用本机 Swift 只读查询该应用可见的普通层窗口，按输出的窗口编号和位置、尺寸核对目标。

```sh
swift - '应用进程名' <<'SWIFT'
import Foundation
import CoreGraphics

let target = CommandLine.arguments[1]
let windows = CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]] ?? []
for window in windows {
    guard window[kCGWindowOwnerName as String] as? String == target,
          window[kCGWindowLayer as String] as? Int == 0,
          let id = window[kCGWindowNumber as String] as? Int else { continue }
    print(id, window[kCGWindowBounds as String] ?? "")
}
SWIFT
```

确认目标后，替换下方的 `<窗口编号>` 和 `<编号>`（本次参考编号），用新目录保存，避免覆盖已有截图。按窗口截取不会切到前台、移动鼠标或发声。

```sh
mkdir -p "$HOME/.tasteprint/references" &&
  mkdir "$HOME/.tasteprint/references/<编号>" &&
  screencapture -l "<窗口编号>" -x -o "$HOME/.tasteprint/references/<编号>/reference.png"
```

如果系统屏幕录制权限受限导致无法截图，如实告知用户，按[学参考第 2 节](../../workflows/learn-reference.md#2-获取参考)改用下一种方式，绝不尝试绕过权限。
