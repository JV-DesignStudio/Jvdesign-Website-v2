extends RefCounted
class_name UIFocus
## ui_focus.gd - small controller/keyboard focus helpers for code-built menus.

## Focus the first enabled Button under root. Call after the UI has been built.
static func focus_first_button(root: Node) -> void:
	if root == null or not is_instance_valid(root):
		return
	for node in root.find_children("*", "Button", true, false):
		var button := node as Button
		if button != null and button.is_visible_in_tree() and not button.disabled:
			button.grab_focus()
			return
