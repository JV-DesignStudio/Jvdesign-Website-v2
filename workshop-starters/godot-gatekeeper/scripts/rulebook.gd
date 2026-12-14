extends Node3D
# rulebook.gd - the board inside the booth that shows today's rule.

var _label: Label3D


func _ready() -> void:
    var board := CSGBox3D.new()
    board.size = Vector3(3.4, 2.0, 0.15)
    var material := StandardMaterial3D.new()
    material.albedo_color = Color(0.11, 0.12, 0.15)
    board.material = material
    add_child(board)

    _label = Label3D.new()
    _label.position = Vector3(0, 0, 0.12)
    _label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
    _label.font_size = 42
    _label.pixel_size = 0.009
    _label.width = 460
    _label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    _label.modulate = Color(0.96, 0.9, 0.7)
    _label.text = "RULEBOOK"
    add_child(_label)


func show_rule(rule_text: String) -> void:
    if _label:
        _label.text = "TODAY'S RULE\n" + rule_text
