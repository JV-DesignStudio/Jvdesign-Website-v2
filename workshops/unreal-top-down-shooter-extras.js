/* unreal-top-down-shooter-extras.js
   Boot.dev-beater: fold-out INSIGHTS (monkey-patched renderStep).
   External file so the page CSP (self + hashes) allows it. */
(function () {
  'use strict';

  /* -- STEP FOLD-OUTS --------------------------------------------------- */
  var INSIGHTS = {
    1: {
      why: 'Every object placed in an Unreal level is an <strong>AActor</strong>. The constructor runs at load time and sets defaults; <strong>BeginPlay</strong> fires when the game actually starts and is the safe place for setup code (binding input, creating widgets, spawning helpers). The <code>GENERATED_BODY()</code> macro inside every <code>UCLASS</code> auto-generates reflection glue that lets Unreal serialize, edit, and garbage-collect the class.',
      mistake: 'Forgetting to add <code>#include "YourClass.generated.h"</code> as the VERY LAST include in the header. Unreal Header Tool (UHT) generates a <code>.generated.h</code> file for every UCLASS and it must be final. Put it anywhere else and the build fails with cryptic macro-redefinition errors that point at the wrong line.'
    },
    2: {
      why: '<code>UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Movement")</code> does three things: registers the variable with Unreal\'s garbage collector (prevents dangling-pointer crashes), exposes it in the Details panel, and makes it readable/writable from Blueprint. Without the macro, a raw <code>float Speed</code> is invisible to the editor and will NOT be tracked by GC.',
      mistake: 'Declaring a <code>UObject*</code> or <code>AActor*</code> pointer without <code>UPROPERTY()</code>. Unreal\'s GC does not know about raw pointers  -  the object can be collected mid-game, leaving a dangling pointer that crashes on next access. Always mark UObject-derived pointers with UPROPERTY, even if you never expose them to the editor.'
    },
    3: {
      why: '<code>PrimaryActorTick.bCanEverTick = true</code> in the constructor opts this Actor into the tick loop. <strong>DeltaTime</strong> is the time in seconds since the last frame  -  roughly 0.016 at 60 fps. Multiplying any per-frame value by DeltaTime converts it from "per frame" to "per second", so movement is identical at 30 fps and 120 fps.',
      mistake: 'Forgetting <code>PrimaryActorTick.bCanEverTick = true</code> in the constructor and wondering why <code>Tick()</code> never fires. This flag defaults to <strong>false</strong> for performance. Unreal skips ticking unused Actors entirely. Always opt in explicitly when you need Tick, and leave it false when you do not.'
    },
    4: {
      why: '<strong>Enhanced Input</strong> separates actions (<code>IA_Move</code>, <code>IA_Shoot</code>) from key bindings. An <strong>Input Mapping Context</strong> groups the bindings and can be swapped at runtime. Calling <code>AddMappingContext()</code> in <code>BeginPlay</code> on the PlayerController activates the set. Without that call the <code>IA_</code> events are <strong>silent</strong>  -  no error, nothing happens on key press.',
      mistake: 'Calling <code>AddMappingContext</code> before <code>GetController&lt;APlayerController&gt;()</code> returns a valid pointer. In very early BeginPlay the controller may not be assigned yet. Always store the result and check <code>IsValid(PC)</code> before using it, or move the binding to <code>PossessedBy</code> which guarantees the controller exists.'
    },
    5: {
      why: '<code>AddMovementInput(Direction, Scale)</code> queues movement into the Actor\'s <strong>UPawnMovementComponent</strong>, which handles physics and collision. Using <code>GetActorForwardVector()</code> and <code>GetActorRightVector()</code> as the direction keeps movement relative to the character\'s facing automatically  -  no manual trig needed.',
      mistake: 'Calling <code>AddMovementInput</code> without a <code>UPawnMovementComponent</code> attached. Without a movement component (like <code>UCharacterMovementComponent</code> on <code>ACharacter</code>) the queued input has nowhere to go and the pawn never moves. Check in the constructor that the component is created and assigned.'
    },
    6: {
      why: '<code>FVector</code> holds a 3D position or direction as three floats. <code>FVector::Normalize()</code> converts to a unit vector (length 1) so direction does not accidentally scale speed. <code>FMath::Clamp</code>, <code>FMath::Lerp</code>, and <code>FMath::VInterpTo</code> (the C++ equivalent of Blueprint\'s RInterp To) are the most-used helpers  -  learn these three and you cover 80% of movement maths.',
      mistake: 'Storing velocity or aim direction in separate <code>float X, Y</code> variables instead of one <code>FVector</code>. As the game grows (3D, physics) this doubles variable count and breaks all of Unreal\'s maths API, which expects FVector. Use FVector from the start  -  it is free and Unreal is built around it.'
    },
    7: {
      why: '<code>PlayerController-&gt;GetHitResultUnderCursor(ECC_Visibility, false, HitResult)</code> casts a ray from the camera through the mouse cursor and fills <strong>HitResult</strong> with the first geometry hit. <code>HitResult.bBlockingHit</code> is <code>false</code> when the cursor is over empty space  -  always check it before using <code>HitResult.ImpactPoint</code> or the aim snaps to world origin (0,0,0).',
      mistake: 'Calling <code>GetHitResultUnderCursor</code> without first casting <code>GetController()</code> to <code>APlayerController*</code>. <code>GetController()</code> returns <code>AController*</code>  -  which is valid for AI-controlled pawns and returns null for the cursor function. Cast to <code>APlayerController*</code> and validate before calling.'
    },
    8: {
      why: 'C++ <code>if / else</code> maps directly to Blueprint Branch nodes. The <code>&amp;&amp;</code> operator <strong>short-circuits</strong>: if the first condition is false, the second never evaluates. This prevents crashes  -  put the null/validity check first: <code>if (IsValid(Target) &amp;&amp; Target-&gt;Health &gt; 0)</code>. If <code>Target</code> is null, the health check is never reached.',
      mistake: 'Using <code>=</code> (assignment) instead of <code>==</code> (comparison) inside an <code>if</code> condition  -  <code>if (bCanShoot = true)</code> assigns true and always evaluates true. The compiler usually warns but won\'t error. Turn on warnings-as-errors with <code>bEnableExceptions = true</code> in Build.cs or look for the warning in the Output Log.'
    },
    9: {
      why: '<code>GetWorld()-&gt;SpawnActor&lt;ABullet&gt;(BulletClass, SpawnTransform)</code> creates a registered, ticking, GC-tracked actor. <code>BulletClass</code> is a <code>TSubclassOf&lt;ABullet&gt;</code> set in the editor  -  designers can pick any Blueprint subclass without touching C++. The return value is <code>null</code> if spawn failed (e.g. spawning inside geometry); always check with <code>IsValid()</code>.',
      mistake: 'Using <code>new ABullet()</code> instead of <code>SpawnActor</code>. <code>new</code> bypasses Unreal\'s object system entirely  -  the actor is not registered to the world, won\'t tick, won\'t replicate, and the GC won\'t track it. It will leak memory immediately. <strong>Always</strong> use <code>SpawnActor</code> for Actors.'
    },
    10: {
      why: '<code>UProjectileMovementComponent</code> handles constant-speed movement, gravity, bouncing, and homing in one component. Setting <code>InitialSpeed</code> and <code>MaxSpeed</code> to the same value gives a fixed-speed bullet. <code>ProjectileGravityScale = 0.f</code> removes gravity for a top-down view. The component reads the owner\'s collision shape for all hit detection automatically.',
      mistake: 'Setting <code>InitialSpeed</code> but leaving <code>MaxSpeed</code> at the default (which may be lower). The component clamps velocity to <code>MaxSpeed</code> and the bullet never reaches <code>InitialSpeed</code>. Always set both to the same value: <code>ProjectileMovement-&gt;InitialSpeed = 2000.f; ProjectileMovement-&gt;MaxSpeed = 2000.f;</code>'
    },
    11: {
      why: '<code>UFUNCTION()</code> marks a function for Unreal\'s reflection system  -  required to call it from Blueprint, bind it to delegates, or invoke it via timer. <code>UFUNCTION(BlueprintCallable)</code> exposes it as a Blueprint node; <code>UFUNCTION(BlueprintImplementableEvent)</code> lets Blueprint override the C++ function. Without UFUNCTION, the function exists in C++ but is invisible everywhere else.',
      mistake: 'Overriding <code>TakeDamage</code> without calling <code>Super::TakeDamage()</code> first. The base <code>AActor::TakeDamage</code> applies damage scale, filters by damage type, and fires delegates that other systems listen to. Skipping Super silently breaks damage modifiers, resistances, and any listener that relies on the base event.'
    },
    12: {
      why: '<code>UAIBlueprintHelperLibrary::SimpleMoveToActor(Controller, Target)</code> starts the AIController\'s pathfinding toward a target, re-pathing around obstacles using the NavMesh. For a simple chasing enemy, calling this every 0.3-0.5 seconds via a timer (not every Tick) gives smooth pursuit without hammering the CPU. The NavMesh must exist in the level for pathfinding to work.',
      mistake: 'Calling <code>SimpleMoveToActor</code> every Tick across 20+ enemies. Each call triggers a full NavMesh path query. At 60 fps, 20 enemies × 60 path queries = 1200 path queries per second  -  the main cause of AI-related frame drops. Use a timer set to 0.3s and only re-path when the target has moved a meaningful distance.'
    },
    13: {
      why: '<code>SphereComponent-&gt;OnComponentBeginOverlap.AddDynamic(this, &amp;AMyClass::OnOverlap)</code> binds the overlap event at runtime. The function signature must exactly match Unreal\'s delegate signature  -  <code>(UPrimitiveComponent* OverlappedComp, AActor* OtherActor, UPrimitiveComponent* OtherComp, int32 OverlapBodyIndex, bool bFromSweep, const FHitResult&amp; SweepResult)</code>. Any mismatch is a compile error.',
      mistake: 'Forgetting to set <code>SetGenerateOverlapEvents(true)</code> on the collision component AND ensure the other component also has overlaps enabled. Both sides must have overlaps on and their channels must be set to Overlap (not Block) against each other. If one is Block, the event fires as an <code>OnHit</code> instead of <code>OnOverlap</code>.'
    },
    14: {
      why: '<code>TArray&lt;AActor*&gt;</code> is Unreal\'s type-safe dynamic array (like <code>std::vector</code>). <code>Add()</code>, <code>Remove()</code>, <code>Num()</code>, and range-based for loops work as expected. <code>IsValidIndex(i)</code> checks bounds before access. Wrapping Actor pointers with <code>UPROPERTY()</code> ensures GC tracks them  -  do this for any TArray holding UObject-derived pointers.',
      mistake: 'Calling <code>Remove()</code> inside a range-based <code>for (auto&amp; Item : Array)</code> loop. The iterator is invalidated by size changes and the loop either skips elements or crashes. For removals, iterate in reverse with an index: <code>for (int32 i = Array.Num()-1; i &gt;= 0; i--)</code>, or collect items to remove in a temporary array and delete after the loop.'
    },
    15: {
      why: 'C++ lambdas (<code>[this]() { ... }</code>) capture variables from the enclosing scope. <code>[this]</code> captures the Actor\'s <code>this</code> pointer, letting the lambda call member functions. Combined with <code>TArray::FindByPredicate</code> or <code>Sort</code>, lambdas replace Blueprint\'s For Each + Branch pairs with a single readable expression.',
      mistake: 'Capturing <code>[&amp;]</code> (by reference) in a lambda stored in a timer or delegate. By-reference captures hold a pointer to the local variable, which is on the stack and gone once the calling function returns. When the timer fires later, the reference is dangling and the crash is hard to trace. Use <code>[this]</code> or capture by value: <code>[val = SomeVar]() { ... }</code>.'
    },
    16: {
      why: '<code>TSubclassOf&lt;ABullet&gt;</code> is a type-safe class reference that only accepts classes derived from <code>ABullet</code>. Exposed with <code>UPROPERTY(EditAnywhere)</code>, it shows as a Blueprint class picker in the editor  -  designers can choose any Bullet Blueprint without touching C++. This is how C++ and Blueprint stay decoupled: C++ defines the interface, Blueprint fills in the data.',
      mistake: 'Using raw <code>UClass*</code> instead of <code>TSubclassOf&lt;ABullet&gt;</code>. <code>UClass*</code> accepts any class  -  including <code>AEnemy</code>  -  and the editor picker shows ALL classes in the project. <code>TSubclassOf&lt;ABullet&gt;</code> restricts the picker to Bullet subclasses, giving you a free compile-time guardrail with zero runtime cost.'
    },
    17: {
      why: '<code>USTRUCT(BlueprintType)</code> groups related data into a named value type. <code>FWaveConfig</code> holding <code>EnemyCount</code>, <code>SpawnDelay</code>, and <code>EnemyClass</code> together is cleaner than three separate arrays. Structs are value types  -  copied on assignment, no GC overhead. <code>UPROPERTY</code> inside a USTRUCT makes individual fields editable from the Details panel.',
      mistake: 'Defining a struct without default values and using it in a <code>TArray&lt;FWaveConfig&gt;</code> UPROPERTY. Without a default constructor, the Details panel cannot create a blank entry in the array (the Add Element button adds a struct with undefined values). Always initialise fields: <code>int32 EnemyCount = 5; float SpawnDelay = 1.0f;</code>'
    },
    18: {
      why: '<code>GetWorldTimerManager().SetTimer(Handle, this, &amp;AMyClass::SpawnWave, Interval, true)</code> calls <code>SpawnWave</code> every <code>Interval</code> seconds when the last parameter is <code>true</code> (looping). <code>FTimerHandle</code> is a cookie that identifies the timer  -  pass it to <code>ClearTimer</code> to cancel waves when the game ends or the player dies.',
      mistake: 'Starting a looping timer and never clearing it. If the Game Mode is destroyed while the timer still holds a callback to <code>this</code>, the next fire crashes on a dangling pointer. Always call <code>GetWorldTimerManager().ClearTimer(SpawnHandle)</code> inside <code>EndPlay(EEndPlayReason::Type)</code> to clean up safely.'
    },
    19: {
      why: '<code>UENUM(BlueprintType) enum class EEnemyType : uint8 { Fast, Tank, Healer }</code> creates a Blueprint-visible, type-safe enum. The <code>uint8</code> backing type is required by Unreal\'s reflection (maximum 255 values). Using an enum in a switch statement instead of magic integers (<code>0 = Fast, 1 = Tank</code>) makes the code self-documenting and prevents out-of-range values at compile time.',
      mistake: 'Using <code>int32</code> instead of <code>uint8</code> as the backing type for a UENUM. Unreal\'s reflection requires <code>uint8</code> for all UENUM declarations. Using any other type causes a header compilation error. The fix is always <code>enum class EMyEnum : uint8</code>  -  the colon-type part is not optional.'
    },
    20: {
      why: '<code>UGameplayStatics::ApplyDamage(Actor, Damage, Instigator, Causer, DamageType)</code> routes damage through Unreal\'s pipeline  -  the target Actor receives it in its <code>TakeDamage()</code> override. The <code>Instigator</code> (usually the PlayerController) enables kill-credit tracking and friendly-fire filtering. Any source that calls ApplyDamage works with any Actor that overrides TakeDamage  -  no direct coupling needed.',
      mistake: 'Directly writing <code>Enemy-&gt;Health -= Damage</code> in the bullet\'s overlap handler. Direct access only works if the bullet knows the exact enemy class. Using <code>ApplyDamage</code> decouples bullet from enemy  -  the bullet does not need to know the target type, and any actor (traps, poison fields) can deal damage the same way.'
    },
    21: {
      why: '<code>UGameplayStatics</code> is a static utility library  -  no object needed, just include and call. <code>GetPlayerPawn(GetWorld(), 0)</code> returns the first player\'s pawn without needing a direct reference. <code>PlaySoundAtLocation</code>, <code>SpawnEmitterAtLocation</code>, <code>OpenLevel</code> are all here  -  these are the Blueprint "Get Player Character", "Play Sound", "Open Level" nodes.',
      mistake: 'Calling <code>UGameplayStatics::GetPlayerPawn</code> inside the <strong>constructor</strong>. In the constructor the World and GameMode do not exist yet  -  the function returns null and any dereference crashes immediately. These world-query functions are only valid in <code>BeginPlay</code> or later when the world is fully initialised.'
    },
    22: {
      why: '<code>LaunchCharacter(Velocity, bXYOverride, bZOverride)</code> applies an instant velocity impulse. Setting <code>bXYOverride = true</code> cancels existing horizontal velocity before applying the dash impulse  -  the dash feels snappy and predictable regardless of which direction the character was moving. Using <code>GetActorForwardVector() * DashSpeed</code> keeps direction relative to character facing.',
      mistake: 'Letting the player spam dash by calling <code>LaunchCharacter</code> every time the key fires, with no cooldown. Store a <code>bool bCanDash = true</code>, set it to <code>false</code> at dash start, and use a <code>FTimerHandle</code> to restore it after the cooldown. Check <code>bCanDash</code> before every <code>LaunchCharacter</code> call.'
    },
    23: {
      why: '<code>CreateWidget&lt;UUserWidget&gt;(GetWorld(), HUDClass)</code> instantiates the Widget in memory; <code>AddToViewport()</code> renders it on screen. Store the pointer in a <code>UPROPERTY()</code> variable  -  without it the GC collects the widget seconds after creation. <code>BindWidget</code> meta inside the Widget C++ class connects a <code>UTextBlock* ScoreText</code> variable to the designer\'s named widget of the same name.',
      mistake: 'Trying to update <code>ScoreText-&gt;SetText()</code> in the same BeginPlay chain immediately after <code>AddToViewport()</code>. Widget <code>NativeConstruct</code> runs after the first tick  -  the text block pointer may not be valid yet. Override <code>NativeConstruct</code> in the Widget C++ class to set initial values, or update the HUD only after the first game event (a hit, a score change).'
    },
    24: {
      why: '<code>AGameModeBase</code> is server-authoritative  -  it handles rules: spawn points, win/lose conditions, player registration. <code>AGameStateBase</code> replicates to all clients and holds shared world state like score and time. Access from anywhere via <code>GetWorld()-&gt;GetAuthGameMode&lt;ATopDownGameMode&gt;()</code>. Even in a single-player game, using the right class now means multiplayer is a future option.',
      mistake: 'Storing per-player score in <code>AGameModeBase</code>. Game Mode does not replicate in multiplayer  -  other clients never see it. Per-player data (score, kills) belongs in <code>APlayerState</code>, which replicates to all clients. Per-game data (time remaining, wave number) belongs in <code>AGameStateBase</code>. Using the wrong base class here means a multiplayer rewrite later.'
    },
    25: {
      why: 'The finished project separates <strong>data</strong> (Structs, Enums, TSubclassOf), <strong>logic</strong> (C++ classes), and <strong>content</strong> (Blueprint subclasses, meshes, sounds) into distinct layers. Each class has one responsibility. This is Unreal\'s core architecture: C++ defines the rules and performance-critical code; Blueprint fills in assets and tweakable values without recompiling.',
      mistake: 'Having written 25 steps of C++ and never opening Blueprint Editor to try it. The power of this workflow is that <code>EnemyClass</code>, <code>BulletClass</code>, speeds, and sounds are all <code>UPROPERTY</code> values set in Blueprint  -  not hardcoded in C++. Try duplicating <code>BP_Enemy</code>, changing its speed and mesh, and spawning it in a wave config without touching a single C++ file.'
    }
  };

  if (typeof window.renderStep === 'function') {
    var _origRender = window.renderStep;
    window.renderStep = function () {
      _origRender.apply(this, arguments);
      injectFoldout();
    };
  }

  function injectFoldout() {
    var activeTab = document.querySelector('#stepsTabs .tab-btn.active');
    var idx = activeTab ? parseInt(activeTab.dataset.arg, 10) : 0;
    var d = INSIGHTS[idx + 1];
    if (!d) return;
    var body = document.getElementById('stepBody');
    if (!body) return;
    var existing = body.querySelector('.step-insights');
    if (existing) existing.remove();
    var anchor =
      body.querySelector('.quiz-gate') ||
      body.querySelector('.concept-fill') ||
      body.querySelector('.predict-challenge') ||
      body.querySelector('.code-challenge') ||
      body.querySelector('.tf-round') ||
      body.querySelector('.order-challenge');
    var html =
      '<div class="step-insights">' +
      (d.why
        ? '<details class="step-insight step-insight--why"><summary><span class="si-icon">&#x1F4A1;</span><span class="si-label">Why does this work?</span></summary><p>' + d.why + '</p></details>'
        : '') +
      (d.mistake
        ? '<details class="step-insight step-insight--mistake"><summary><span class="si-icon">&#x26A0;&#xFE0F;</span><span class="si-label">Common mistake</span></summary><p>' + d.mistake + '</p></details>'
        : '') +
      '</div>';
    var tmp = document.createElement('div');
    tmp.innerHTML = html;
    if (anchor) { body.insertBefore(tmp.firstChild, anchor); }
    else { body.appendChild(tmp.firstChild); }
  }

  document.addEventListener('DOMContentLoaded', function () { injectFoldout(); });
})();
