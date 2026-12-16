

    function enemyFire(enemy, baseDir, projectiles){
        //Steal gadget OOP
        let spread = 30
        for(let i=0; i<projectiles; i++){
            let angle
            if(projectiles != 1){angle = baseDir.angle() + (i*(spread/projectiles))-(spread/2)}
            else{angle = baseDir.angle()}
            const direction = Vec2.fromAngle(angle)
            const projectile = add([
                pos(enemy.pos),
                sprite("enemyBullet"),
                //New kaplay engine collision requires isSensor
                area({ collisionIgnore: ["dash","beam"], isSensor: true }),
                anchor("center"),
                color(255, 20, 20),
                "enemyBeam",
                "object",
                //Projectile speed scales with difficulty
                { speed: Math.max(350, enemy.speed*0.5) , dir: direction.unit() },
                offscreen({ destroy: true }),   //Save memory
            ])
            //Move to player by speed attribute value
            projectile.onUpdate(() => {if(!isPaused){projectile.move(projectile.dir.scale(projectile.speed))}})
            spawnParticles(enemy.pos, angle, enemyBeamEffect)
            /*Trail effect code
            let trailEffectGenerator = loop(0.16, () => {
                //Beam trail particles
                if(!projectile.exists()){trailEffectGenerator.cancel();return}
                else{spawnParticles(projectile.pos, angle+180, enemyBeamTrailEffect)}
            })*/
            projectile.onCollide("player", (player) => {
                attackPlayer(Math.round(enemy.enemyDamage/projectiles))
                destroy(projectile)
            })
        }
    }

    function pullPlayer(enemy, strength){
        let direction = enemy.pos.sub(player.pos).unit()
        player.momentum = player.momentum.add(direction.scale(80*strength)) //Add momentum vector scaling with speed
        spawnParticles(player.pos, direction.angle(), pullEffect)
    }

















    class BeamGadget{
        constructor(beamSpeed, beamColor, beamDamage, magSize, beamsFired, spread, recoilForce, reloadTime, isFullAuto = false, fireRate = 100, penetration = 0, critChance){
            this.beamSpeed = beamSpeed
            this.beamColor = beamColor
            this.beamDamage = beamDamage
            this.magSize = magSize
            this.ammoInMag = magSize  //Current charge in magazine
            this.reloadTime = reloadTime  //Seconds to reload the weapon
            this.isReloading = false
            this.reloadTimer = 0
            this.beamsFired = beamsFired //So shotguns can use same code, just increase beams fired (pellets?)
            this.spread = spread
            this.recoilForce = recoilForce  //Force of recoil that pushes player back
            this.isFullAuto = isFullAuto
            this.fireRate = fireRate      //Milliseconds between shots when full auto is enabled
            this.lastFireTime = 0         //Track time between automatic shots rather than dt()
            this.penetration = penetration //Number of enemies a beam can pass through before disappearing
            this.critChance = critChance
            this.lifeSteal = 0
        }
        
        canFire(){
            return this.ammoInMag > 0 && !this.isReloading   //Checks gadget has charge and is not reloading
        }
        reload(){
            if(this.isReloading || this.ammoInMag >= this.magSize){
                return false    //Can't reload while already reloading or already full
            }
            this.isReloading = true
            this.reloadTimer = this.reloadTime
            return true
        }
        updateReload(dt){   //Update internal reload timer
            if(!this.isReloading){
                return
            }
            this.reloadTimer -= dt  //Decrease reload timer by time passed
            if(this.reloadTimer <= 0){
                this.isReloading = false
                this.reloadTimer = 0
                this.ammoInMag = this.magSize
            }
        }
        fireWeapon(){
            if(!this.canFire()){
                if(this.ammoInMag <= 0){
                    ammoLabel.text = `Reload (${controlBindings.reload})`
                }
                return false  //Cannot fire if no charge in magazine
            }
            if(this.isFullAuto){
                const now = Date.now()
                if(now - this.lastFireTime < this.fireRate){    //If enough time has passed: fire
                    return false
                }
                this.lastFireTime = now
            }
            shake(0.004*(this.recoilForce))
            const baseDir = toWorld(mousePos()).sub(player.pos).unit()  //toWorld() lets func work outside initial map boundaries for camera code
            const damage = this.beamDamage
            
            //Apply recoil
            const recoilDir = baseDir.scale(-this.recoilForce)  //Opposite to beam fire direction
            player.recoil = player.recoil.add(recoilDir)
        
            for(let i = 0; i < this.beamsFired; i++){
                let angle
                if(this.beamsFired != 1){angle = baseDir.angle() + (i*(this.spread/this.beamsFired))-(this.spread/2)}   //Equal spread for shotguns
                else{angle = baseDir.angle() + rand(-this.spread, this.spread)} //Use spread as max possible random angle deviation
                const direction = Vec2.fromAngle(angle)
                const beam = add([
                    pos(player.pos.add(direction.scale(blasterSprite.width))),  //Leave weapon barrel
                    sprite(`${beamSprite}`),
                    scale(0.6),
                    rotate(angle),
                    //New kaplay engine collision requires isSensor
                    area({ isSensor: true }),
                    anchor("center"),
                    "beam",   //For collision detection
                    "object",
                    { speed: this.beamSpeed, dir: direction, penetration: this.penetration },
                    offscreen({ destroy: true, distance: 1000 }),   //Save processing power
                ])
                beam.onUpdate(() => {
                    //Moves in dir by speed every frame
                    if(!isPaused){beam.move(beam.dir.scale(this.beamSpeed))}
                })
                let trailEffect = loop(0.16, () => {
                    //Beam trail particles
                    if(!beam.exists()){trailEffect.cancel();return}
                    else{spawnParticles(beam.pos, beam.angle+180, beamTrailEffect)}
                })
                beam.onCollide("enemy", (enemy) => {
                    if(this.critChance > 1){    //Special crit
                        if(this.lifeSteal > 0){healPlayer(this.lifeSteal*2)}
                        else{enemy.hp -= (damage*2*this.critChance)}
                        spawnParticles(enemy.pos, 0, superCriticalHitEffect)
                        spawnText(enemy.pos, (damage*2*this.critChance).toFixed(0), rgb(0, 255, 242))
                        if(beam.penetration > 0){beam.penetration--}
                        else{beam.destroy()}
                    }
                    else if(Math.random() <= this.critChance){       //Crit
                        if(this.lifeSteal > 0){healPlayer(this.lifeSteal*2)}
                        enemy.hp -= (damage*2)
                        spawnParticles(enemy.pos, 0, criticalHitEffect)
                        spawnText(enemy.pos, (damage*2).toFixed(0), rgb(255, 255, 0))
                        if(beam.penetration > 0){beam.penetration--}
                        else{beam.destroy()}
                    }
                    else{   //Normal hit
                        if(this.lifeSteal > 0){healPlayer(this.lifeSteal)}
                        spawnParticles(enemy.pos, 0, hitEffect)
                        spawnText(enemy.pos, damage.toFixed(0))
                        enemy.hp -= (damage)
                        if(beam.penetration > 0){beam.penetration--}
                        else{beam.destroy()}
                    }
                    enemy.use(color(rgb(255, 0, 0)))
                    if(enemy.has("boss")){
                        bossHealthBar.color = rgb(255, 255, 255)
                        spawnParticles(enemy.pos, beam.angle, bossHitEffect)
                    }
                    wait(0.1, () => {
                        //Bosses dont have colorRGB attribute
                        enemy.use(color(enemy.colorRGB || rgb(255, 255, 255)))
                        bossHealthBar.color = rgb(255, 0, 0)
                    })
                })
            }
            spawnParticles(player.pos.add(Vec2.fromAngle(baseDir.angle()).scale(blasterSprite.width)), blasterSprite.angle, muzzelEffect)
            this.ammoInMag--    //Decrease charge count in magazine
            return true //Success
        }
    }

        let laser = add([
            rect(laserLength, 6),
            pos(boss.pos),
            anchor("left"),
            rotate(targetAngle),
            color(255, 50, 50),
            opacity(0.4),
            z(10),
            {
                flashTimer: 0,
                hasHitPlayer: false,
            }
        ])

        //Tween the warning beam slightly wider before firing
        tween(
            laser.height,
            14,
            0.8,
            (val) => laser.height = val,
            easings.easeOutQuad
        )

        //Use onUpdate and dt() to animate the white flashing and lock position to boss
        laser.onUpdate(() => {
            //Keep the laser anchored to the boss if the boss moves
            laser.pos = boss.pos

            if(!laser.isFiring){
                laser.flashTimer += dt()
                laser.angle = player.pos.sub(boss.pos).angle()
                
                //Rapidly alternate between red and white using a sine wave
                if(Math.sin(laser.flashTimer * 35) > 0){
                    laser.color = rgb(255, 255, 255) //Flash white
                    laser.opacity = 0.85
                }
                else{
                    laser.color = rgb(255, 50, 50) // Back to red
                    laser.opacity = 0.35
                }
            }
        })


        wait(0.7, () => {
            if(!laser.exists()){return}

            laser.isFiring = true
            laser.color = rgb(255, 255, 255)
            laser.opacity = 1
            wait(0.25, () => {
                // Add collision area now that the beam is active
                laser.use(area({isSensor: true}))

                // Check collision with player during the active blast
                laser.onCollide("player", (player) => {
                    if(!laser.hasHitPlayer){
                        attackPlayer(boss.enemyDamage)
                    }
                })

                // Tween the beam expanding to full width, then shrinking away
                tween(
                    laser.height,
                    maxLaserWidth,
                    0.1,
                    (val) => laser.height = val,
                    easings.easeOutBack
                ).then(() => {
                    // Shrink width and fade out after impact
                    tween(
                        laser.height,
                        0,
                        0.25,
                        (val) => laser.height = val,
                        easings.easeInQuad
                    ).then(() => {
                        destroy(laser)
                    })
                })
            })
        })

    onUpdate(() => {
        if(mouseDown && gadgetGlobal.isFullAuto && !isPaused){    //Use full auto every frame if true
            if(gadgetGlobal.fireWeapon()){    //Automatic zapping while held down
                ammoLabel.text = `${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`
            }
            controlsLabel.text = ``
        }
    })

    fireWeapon() {
        // Redirect to charging if this is a charge weapon
        if (this.isChargeWeapon) {
            if (!this.isCharging) this.startCharge()
            return false 
        }

        if (!this.canFire()) {
            if (this.ammoInMag <= 0) {
                ammoLabel.text = `Reload (${controlBindings.reload})`
            }
            return false
        }
        if (this.isFullAuto) {
            const now = Date.now()
            if (now - this.lastFireTime < this.fireRate) {
                return false
            }
            this.lastFireTime = now
        }
        
        shake(0.004 * this.recoilForce)
        const baseDir = toWorld(mousePos()).sub(player.pos).unit()
        const damage = this.beamDamage

        const recoilDir = baseDir.scale(-this.recoilForce)
        player.recoil = player.recoil.add(recoilDir)

        for (let i = 0; i < this.beamsFired; i++) {
            let angle
            if (this.beamsFired != 1) {
                angle = baseDir.angle() + (i * (this.spread / this.beamsFired)) - (this.spread / 2)
            } else {
                angle = baseDir.angle() + rand(-this.spread, this.spread)
            }
            
            const direction = Vec2.fromAngle(angle)
            const beam = add([
                pos(player.pos.add(direction.scale(blasterSprite.width))),
                sprite(`${beamSprite}`),
                scale(0.6),
                rotate(angle),
                area({ isSensor: true }),
                anchor("center"),
                "beam",
                "object",
                { speed: this.beamSpeed, dir: direction, penetration: this.penetration },
                offscreen({ destroy: true, distance: 1000 }),
            ])

            beam.onUpdate(() => {
                if (!isPaused) beam.move(beam.dir.scale(this.beamSpeed))
            })

            let trailEffect = loop(0.16, () => {
                if (!beam.exists()) { trailEffect.cancel(); return }
                else { spawnParticles(beam.pos, beam.angle + 180, beamTrailEffect) }
            })

            beam.onCollide("enemy", (enemy) => {
                this.applyDamageToEnemy(enemy, damage, beam.angle)
                if (beam.penetration > 0) { beam.penetration-- }
                else { beam.destroy() }
            })
        }

        spawnParticles(player.pos.add(Vec2.fromAngle(baseDir.angle()).scale(blasterSprite.width)), blasterSprite.angle, muzzelEffect)
        this.ammoInMag--
        return true
    }
}

//Import kaboom.js
//Electron or Cordova
//
//import kaboom from "https://unpkg.com/kaplay@4000.0.0-alpha.27.1/dist/kaplay.mjs"
//CDN blocked so npm install
import kaboom from "./kaplay.mjs"
 
//Get the canvas element
const canvas = document.getElementById('gameCanvas')

//Initialize kaboom with canvas element
kaboom({
    pixelDensity: 1,    //Possibly improves mobile performance
    canvas: canvas,
    width: window.innerWidth,
    height: window.innerHeight,
    background: [red, green, blue],
    letterBox: true,    //Prevent resize abuse
})

loadShader("pixelate", null, `
    uniform float u_size;
    uniform vec2 u_resolution;
    vec4 frag(vec2 pos, vec2 uv, vec4 color, sampler2D tex) {
        if (u_size <= 0.0) return def_frag();
        vec2 nsize = vec2(u_size / u_resolution.x, u_size / u_resolution.y);
        float x = floor(uv.x / nsize.x + 0.5);
        float y = floor(uv.y / nsize.y + 0.5);
        return texture2D(tex, vec2(x, y) * nsize) * color;
    }
`)

loadFont("jersey", "customFont.ttf", {})    //Custom font, o means outlined
loadFont("jerseyo", "customFont.ttf", { 
    outline: 4
})

loadRoot("sprites/")    //Find folder

loadSprite("piskel", "piskel.png", {
    //Define cols and rows
    sliceX : 2,
    sliceY : 3,
    anims: {
        //Identify animation frames
        //Speed cannot be 0 for static animations
        idle: { from: 0, to: 1, speed: 4, loop: true },
        run: { from: 2, to: 3, speed: 5, loop: true },
        slide: { from: 4, to: 4, speed: 1, loop: true },
    }
})

//Load sprite textures
loadSprite("ghosty", "ghosty.png")
loadSprite("gigagantrum", "gigagantrum.png")
loadSprite("pumpka", "pumpka.png")
loadSprite("skuller", "skuller.png")
loadSprite("glady", "glady.png")
loadSprite("flowy", "flowy.png")
loadSprite("beantle", "beantle.png")
loadSprite("marroc", "marroc.png")
loadSprite("lenva", "lenva.png")
loadSprite("zombean", "zombean.png")
loadSprite("ghostiny", "ghostiny.png")
loadSprite("moneyBag", "moneyBag.png")
loadSprite("egg", "egg.png")
loadSprite("eggCracked", "eggCracked.png")
loadSprite("coin", "coin.png")
loadSprite("blaster", "gun.png")
loadSprite("dino", "dino.png")
loadSprite("blast", "blast.png")
loadSprite("beam", "beam.png")
loadSprite("cycler", "cycler.png")
loadSprite("charge", "charge.png")
loadSprite("bag", "bag.png")
loadSprite("grass", "spike.png")
loadSprite("rock", "rock.png")
loadSprite("mushroom", "mushroom.png")
loadSprite("spawnMarker", "spawnMarker.png")
loadSprite("beamBullet", "beamBullet.png")
loadSprite("sparkBullet", "sparkBullet.png")
loadSprite("blastBullet", "blastBullet.png")
loadSprite("cyclerBullet", "cyclerBullet.png")
loadSprite("enemyBullet", "enemyBullet.png")
loadSprite("crosshair", "crosshair.png")
loadSprite("treasure", "treasure.png")
loadBean()

scene("startButton", () => {
    setCursor("default")
    let textColor = rgb(0, 0, 0)
    setBackground(rgb(red, green, blue))
    const btn = add([
        rect(240, 80, { radius: 8 }),
        pos(center()),
        area(),
        scale(1),       //Must initialise scale component to be used later
        anchor("center"),
        outline(4),
        color(232, 232, 232),
    ])
    btn.add([
        text(`START`, { 
            font: "jersey",
            size: 50 
        }),
        anchor("center"),
        color(80, 80, 80),
    ])
    btn.onHoverUpdate(() => {
        btn.color = rgb(200, 200, 200)
        btn.use(scale(1.1))
        setCursor("pointer")
    })
    btn.onHoverEnd(() => {
        btn.use(scale(1))
        btn.color = rgb(232, 232, 232)
        setCursor("default")
    })
    btn.onClick(() => go(levelGlobal))
    add([
        text(`Press ${controlBindings.dash} to dash`,{  //Hint controls
            font: "jersey",
            size: 40
        }),
        pos(center().x, center().y + 100),
        anchor("center"),
        color(100, 100, 100)
    ])
})

scene(1, () => {
    setCursor("none")
    let red = 255
    let green = 255
    let blue = 255
    let textColor = rgb(255, 255, 255)
    //if(darkMode){red = 0; green = 0; blue = 0; textColor = rgb(255, 255, 255)}
    //else{red = 255; green = 255; blue = 255; textColor = rgb(255, 255, 255)}
    setBackground(rgb(0, 0, 0))
    setGravity(0)

if(pixelate){
    usePostEffect("pixelate", { "u_resolution": vec2(width(), height()), "u_size": 3 })
}
else{usePostEffect("", { })}

    //Define map size
    const minX = 0
    const minY = 0
    const maxX = 2400
    const maxY = 1800

    let mapRGB = choose(colors) //Rand color from website.js

    add([
        pos(minX, minY),
        rect(maxX, maxY),
        area({ collisionIgnore: ["object"],}),  //Map colour object
        body({ isStatic: true }),
        color(mapRGB),
        opacity(0.5)
    ])

    for(let i = 0; i<15; i++){
        const grass = add([
            pos(rand(minX + 100, maxX - 100), rand(minY + 100, maxY - 100)),
            sprite("grass"),
            area({ collisionIgnore: ["object"],}),
            body({ isStatic: true }),
            color(mapRGB)
        ])
    }
    
    for(let i = 0; i<10; i++){
        const rock = add([
            pos(rand(minX + 100, maxX - 100), rand(minY + 100, maxY - 100)),
            sprite("rock"),
            area({ collisionIgnore: ["object"],}),
            body({ isStatic: true }),
            color(mapRGB),
        ])
    }

    let round = 0
    let isRoundSpecial = false
    let roundComplete = false
    //Calculate added difficulty level
    let diffLevel = Number(document.getElementById('difficultySlider').value)
    diffLevel *= diffLevel  //Make values fall at a greater range
    diffLevel /= 9
    diffLevel = diffLevel.toFixed(1)

    const enemies = []      //Used for movement and attack logic
    const spawnDist = 500
    let enemiesDied = 0
    upgradeText = "error"
    upgradesToApply = []
    let upgradeQuality = 1
    let isPaused = false
    let mouseDown = false
    coins = 0
    upgradeCostIncrease = Number(document.getElementById('difficultySlider').value)
    let coinMagForce = 20000
    let coinMagnetDist = 300
    document.getElementById("coinsCount").textContent = `Coins: ${coins}`
    document.getElementById('chosenUpgrade').textContent = 'No upgrade chosen'
    upgradesPurchased = 0
    const beamSprite = `${selectedGadget.toLowerCase()}Bullet`  //Choose what sprite to use

    let playerPredictedPos

    //Code for beam gadget class
    class BeamGadget {
        constructor(
            beamSpeed, beamColor, beamDamage, magSize, beamsFired, spread, recoilForce, reloadTime, 
            isFullAuto = false, fireRate = 100, penetration = 0, critChance = 0,
            chargeConfig = null // Pass an object here for charge lasers, or leave null for normal guns
        ) {
            this.beamSpeed = beamSpeed
            this.beamColor = beamColor
            this.beamDamage = beamDamage
            this.magSize = magSize
            this.ammoInMag = magSize
            this.reloadTime = reloadTime
            this.isReloading = false
            this.reloadTimer = 0
            this.beamsFired = beamsFired
            this.spread = spread
            this.recoilForce = recoilForce
            this.isFullAuto = isFullAuto
            this.fireRate = fireRate
            this.lastFireTime = 0
            this.penetration = penetration
            this.critChance = critChance
            this.lifeSteal = 0

            // Charge Laser Properties
            this.isChargeWeapon = chargeConfig !== null
            if (this.isChargeWeapon) {
                this.minChargeTime = chargeConfig.minChargeTime || 0.7 // Minimum hold time to fire
                this.maxChargeTime = chargeConfig.maxChargeTime || 2.0 // Time to reach max damage
                this.maxChargeMult = chargeConfig.maxChargeMult || 2.5 // Damage multiplier at full charge
                this.laserLength = chargeConfig.laserLength || 1200
                this.maxLaserWidth = chargeConfig.maxLaserWidth || 28
            }
            
            this.isCharging = false
            this.chargeTimer = 0
            this.activeTelegraph = null
        }

        canFire() {
            return this.ammoInMag > 0 && !this.isReloading
        }

        reload() {
            if (this.isReloading || this.ammoInMag >= this.magSize || this.isCharging) {
                return false
            }
            this.isReloading = true
            this.reloadTimer = this.reloadTime
            return true
        }

        updateReload(dt) {
            if (!this.isReloading) return
            this.reloadTimer -= dt
            if (this.reloadTimer <= 0) {
                this.isReloading = false
                this.reloadTimer = 0
                this.ammoInMag = this.magSize
            }
        }

        // Shared damage, crit, lifesteal, and flash logic for both projectiles and lasers
        applyDamageToEnemy(enemy, baseDamage, hitAngle) {
            let finalDamage = baseDamage

            if (this.critChance > 1) { // Special crit
                finalDamage = baseDamage * 2 * this.critChance
                if (this.lifeSteal > 0) healPlayer(this.lifeSteal * 2)
                else enemy.hp -= finalDamage
                spawnParticles(enemy.pos, 0, superCriticalHitEffect)
                spawnText(enemy.pos, finalDamage.toFixed(0), rgb(0, 255, 242))
            } 
            else if (Math.random() <= this.critChance) { // Normal crit
                finalDamage = baseDamage * 2
                if (this.lifeSteal > 0) healPlayer(this.lifeSteal * 2)
                enemy.hp -= finalDamage
                spawnParticles(enemy.pos, 0, criticalHitEffect)
                spawnText(enemy.pos, finalDamage.toFixed(0), rgb(255, 255, 0))
            } 
            else { // Normal hit
                if (this.lifeSteal > 0) healPlayer(this.lifeSteal)
                enemy.hp -= finalDamage
                spawnParticles(enemy.pos, 0, hitEffect)
                spawnText(enemy.pos, finalDamage.toFixed(0))
            }

            enemy.use(color(rgb(255, 0, 0)))
            if (enemy.has("boss")) {
                bossHealthBar.color = rgb(255, 255, 255)
                spawnParticles(enemy.pos, hitAngle, bossHitEffect)
            }
            wait(0.1, () => {
                if (!enemy.exists()) return
                enemy.use(color(enemy.colorRGB || rgb(255, 255, 255)))
                if (enemy.has("boss")) bossHealthBar.color = rgb(255, 0, 0)
            })
        }

    startCharge() {
        if (!this.isChargeWeapon || !this.canFire() || this.isCharging) {
            if (this.ammoInMag <= 0) {
                ammoLabel.text = `Reload (${controlBindings.reload})`
            }
            return
        }

        this.isCharging = true
        this.chargeTimer = 0

        const baseDir = toWorld(mousePos()).sub(player.pos).unit()
        
        // Create the telegraph beam anchored to the weapon barrel
        const telegraph = add([
            rect(this.laserLength, 4),
            pos(player.pos.add(baseDir.scale(blasterSprite.width))),
            anchor("left"),
            rotate(baseDir.angle()),
            color(this.beamColor || rgb(255, 50, 50)),
            opacity(0.35),
            z(10),
            { flashTimer: 0 }
        ])

        telegraph.onUpdate(() => {
            if (isPaused) return
            
            // Track player position and aim
            const aimDir = toWorld(mousePos()).sub(player.pos).unit()
            telegraph.pos = player.pos.add(aimDir.scale(blasterSprite.width))
            telegraph.angle = aimDir.angle()

            // Calculate charge progress (0.0 to 1.0)
            const chargeRatio = Math.min(this.chargeTimer / this.maxChargeTime, 1)
            
            // Widen telegraph beam as it charges up
            telegraph.height = 4 + (chargeRatio * 10)

            // Once minimum threshold is reached, flash rapidly to signal it's ready to fire
            if (this.chargeTimer >= this.minChargeTime) {
                telegraph.flashTimer += dt()
                // Flash faster the closer it gets to max overcharge
                const flashSpeed = 25 + (chargeRatio * 35) 
                if (Math.sin(telegraph.flashTimer * flashSpeed) > 0) {
                    telegraph.color = rgb(255, 255, 255)
                    telegraph.opacity = 0.85
                } else {
                    telegraph.color = this.beamColor || rgb(255, 50, 50)
                    telegraph.opacity = 0.45
                }
            }
        })

        this.activeTelegraph = telegraph
    }

    updateCharge(dt) {
        if (!this.isCharging) return
        this.chargeTimer = Math.min(this.chargeTimer + dt, this.maxChargeTime)
    }

    releaseCharge() {
        if (!this.isCharging) return false

        const heldTime = this.chargeTimer
        this.isCharging = false
        this.chargeTimer = 0

        if (this.activeTelegraph && this.activeTelegraph.exists()) {
            destroy(this.activeTelegraph)
            this.activeTelegraph = null
        }

        // Cancel shot if released before minimum charge time
        if (heldTime < this.minChargeTime) {
            return false 
        }

        // Calculate extra damage based on how long it was held past minChargeTime
        const extraTime = Math.max(0, heldTime - this.minChargeTime)
        const extraWindow = Math.max(0.01, this.maxChargeTime - this.minChargeTime)
        const chargeProgress = Math.min(extraTime / extraWindow, 1) // 0 at min charge, 1 at max charge
        
        const damageMultiplier = 1 + chargeProgress * (this.maxChargeMult - 1)
        const finalDamage = this.beamDamage * damageMultiplier

        this.fireLaserBlast(finalDamage, chargeProgress)
        return true
    }

    fireLaserBlast(finalDamage, chargeProgress) {
        const baseDir = toWorld(mousePos()).sub(player.pos).unit()
        const angle = baseDir.angle()

        // Scale recoil and screen shake with charge level
        const scaledRecoil = this.recoilForce * (1 + chargeProgress * 0.5)
        shake(0.004 * scaledRecoil)
        player.recoil = player.recoil.add(baseDir.scale(-scaledRecoil))

        // Scale beam thickness with charge level
        const blastWidth = this.maxLaserWidth * (0.6 + 0.4 * chargeProgress)

        const laser = add([
            rect(this.laserLength, blastWidth),
            pos(player.pos.add(baseDir.scale(blasterSprite.width))),
            anchor("left"),
            rotate(angle),
            color(255, 255, 255),
            opacity(1),
            area({ isSensor: true }),
            z(10),
            { hitEnemies: new Set() } // Prevents hitting the same enemy every frame while shrinking
        ])

        // Check collision with enemies (pierces everything in the line)
        laser.onCollide("enemy", (enemy) => {
            if (!laser.hitEnemies.has(enemy.id)) {
                laser.hitEnemies.add(enemy.id)
                this.applyDamageToEnemy(enemy, finalDamage, angle)
            }
        })

        // Expand slightly on impact, then shrink away
        tween(
            laser.height,
            blastWidth * 1.25,
            0.08,
            (val) => laser.height = val,
            easings.easeOutBack
        ).then(() => {
            tween(
                laser.height,
                0,
                0.25,
                (val) => laser.height = val,
                easings.easeInQuad
            ).then(() => {
                destroy(laser)
            })
        })

        spawnParticles(player.pos.add(baseDir.scale(blasterSprite.width)), blasterSprite.angle, muzzelEffect)
        this.ammoInMag--
    }

    fireWeapon() {
        // Redirect to charging if this is a charge weapon
        if (this.isChargeWeapon) {
            if (!this.isCharging) this.startCharge()
            return false 
        }

        if (!this.canFire()) {
            if (this.ammoInMag <= 0) {
                ammoLabel.text = `Reload (${controlBindings.reload})`
            }
            return false
        }
        if (this.isFullAuto) {
            const now = Date.now()
            if (now - this.lastFireTime < this.fireRate) {
                return false
            }
            this.lastFireTime = now
        }
        
        shake(0.004 * this.recoilForce)
        const baseDir = toWorld(mousePos()).sub(player.pos).unit()
        const damage = this.beamDamage

        const recoilDir = baseDir.scale(-this.recoilForce)
        player.recoil = player.recoil.add(recoilDir)

        for (let i = 0; i < this.beamsFired; i++) {
            let angle
            if (this.beamsFired != 1) {
                angle = baseDir.angle() + (i * (this.spread / this.beamsFired)) - (this.spread / 2)
            } else {
                angle = baseDir.angle() + rand(-this.spread, this.spread)
            }
            
            const direction = Vec2.fromAngle(angle)
            const beam = add([
                pos(player.pos.add(direction.scale(blasterSprite.width))),
                sprite(`${beamSprite}`),
                scale(0.6),
                rotate(angle),
                area({ isSensor: true }),
                anchor("center"),
                "beam",
                "object",
                { speed: this.beamSpeed, dir: direction, penetration: this.penetration },
                offscreen({ destroy: true, distance: 1000 }),
            ])

            beam.onUpdate(() => {
                if (!isPaused) beam.move(beam.dir.scale(this.beamSpeed))
            })

            let trailEffect = loop(0.16, () => {
                if (!beam.exists()) { trailEffect.cancel(); return }
                else { spawnParticles(beam.pos, beam.angle + 180, beamTrailEffect) }
            })

            beam.onCollide("enemy", (enemy) => {
                this.applyDamageToEnemy(enemy, damage, beam.angle)
                if (beam.penetration > 0) { beam.penetration-- }
                else { beam.destroy() }
            })
        }

        spawnParticles(player.pos.add(Vec2.fromAngle(baseDir.angle()).scale(blasterSprite.width)), blasterSprite.angle, muzzelEffect)
        this.ammoInMag--
        return true
    }

    }

    //Particle effect presets, should lower counts in future for performance
    //or find other solution
    let superCriticalHitEffect = {
        count: 18,
        minSpeed: 150,
        maxSpeed: 800,
        life: 0.4,
        size: 10,
        spread : 360,
        colors: [rgb(150, 234, 255), rgb(40, 133, 255), rgb(20, 59, 255)],
    }
    let criticalHitEffect = {
        count: 8,
        minSpeed: 150,
        maxSpeed: 800,
        life: 0.4,
        size: 10,
        spread : 360,
        colors: [rgb(255, 240, 150), rgb(255, 255, 61), rgb(255, 231, 20)],
    }
    let hitEffect = {
        count: 4,
        minSpeed: 150,
        maxSpeed: 600,
        life: 0.4,
        size: 10,
        spread : 360,
        colors: [rgb(255, 255, 255)],
    }
    let playerHitEffect = {
        count: 12,
        minSpeed: 350,
        maxSpeed: 1000,
        life: 0.1,
        size: 10,
        spread : 360,
        colors: [rgb(255, 50, 50), rgb(151, 53, 53), rgb(255, 0, 0)],
    }
    let bossHitEffect = {
        count: 20,
        minSpeed: 350,
        maxSpeed: 800,
        life: 0.4,
        size: 10,
        spread : 30,
        colors: [rgb(255, 50, 50), rgb(151, 53, 53), rgb(255, 0, 0)],
    }
    let skullerSummonEffect = {
        count: 15,
        minSpeed: 150,
        maxSpeed: 500,
        life: 0.4,
        size: 10,
        spread : 360,
        colors: [rgb(8, 69, 0), rgb(0, 0, 0), rgb(34, 99, 33)],
    }
    let flowyHealEffect = {
        count: 15,
        minSpeed: 250,
        maxSpeed: 800,
        life: 0.6,
        size: 10,
        spread : 360,
        colors: [rgb(0, 255, 0), rgb(0, 172, 0)],
    }
    let beantlePoisonEffect = {
        count: 15,
        minSpeed: 150,
        maxSpeed: 850,
        life: 0.5,
        size: 10,
        spread : 360,
        colors: [rgb(26, 132, 0), rgb(0, 190, 0), rgb(0, 99, 0)],
    }
    let marrocTeleportEffect = {
        count: 25,
        minSpeed: 200,
        maxSpeed: 850,
        life: 0.4,
        size: 10,
        spread : 360,
        colors: [rgb(255, 132, 0), rgb(255, 89, 0), rgb(99, 71, 0)],
    }

    let muzzelEffect = {
        count: 12,
        minSpeed: 150,
        maxSpeed: 800,
        life: 0.24,
        size: 6,
        spread : 24,
        colors: [rgb(255, 240, 150), rgb(255, 160, 40), rgb(255, 80, 20)],
    }
    let beamTrailEffect = {
        count: 5,
        minSpeed: 100,
        maxSpeed: 600,
        life: 0.16,
        size: 6,
        spread : 16,
        colors: [rgb(255, 240, 150), rgb(255, 160, 40), rgb(255, 80, 20)],
    }
    let enemyBeamEffect = {
        count: 15,
        minSpeed: 200,
        maxSpeed: 800,
        life: 0.25,
        size: 10,
        spread : 30,
        colors: [rgb(255, 0, 0), rgb(157, 0, 0)],
    }
    let pullEffect = {
        count: 15,
        minSpeed: 500,
        maxSpeed: 1500,
        life: 0.4,
        size: 10,
        spread : 24,
        colors: [rgb(255, 0, 0), rgb(157, 0, 0)],
    }

    let dashEffect = {
        count: 15,
        minSpeed: 1500,
        maxSpeed: 2500,
        life: 0.4,
        size: 10,
        spread : 24,
        colors: [rgb(189, 189, 189), rgb(122, 122, 122), rgb(9, 9, 9)],
    }
    let treasureEffect = {
        count: 20,
        minSpeed: 100,
        maxSpeed: 500,
        life: 0.6,
        size: 8,
        spread : 360,
        colors: [rgb(255, 255, 255), rgb(255, 255, 255), rgb(255, 255, 61)],
    }
    let treasureFoundEffect = {
        count: 40,
        minSpeed: 300,
        maxSpeed: 1500,
        life: 1,
        size: 10,
        spread : 360,
        colors: [rgb(0, 255, 208), rgb(255, 255, 61), rgb(255, 112, 217)],
    }


    //Must add default angle rather than rely on the blasterSprite.angle being used
    function spawnParticles(spawnPos, fireAngle, particleData){
        if(!particleEffects){return}
        let count = particleData.count
        let minSpeed = particleData.minSpeed
        let maxSpeed = particleData.maxSpeed
        let life = particleData.life
        let size = particleData.size
        let spread = particleData.spread
        let colors = particleData.colors

        for (let i = 0; i < count; i++) {
            const angleOffset = rand(-spread / 2, spread / 2)
            const finalAngle = fireAngle + angleOffset
            
            const dir = Vec2.fromAngle(finalAngle)
            const speed = rand(minSpeed, maxSpeed)

            const particle = add([
                pos(spawnPos),
                rect(size, size),
                color(choose(colors)),
                opacity(1),
                anchor("center"),
                rotate(finalAngle),
                lifespan(life, { fade: life * 0.8 }),
                z(10),
                {
                    velocity: dir.scale(speed),
                },
                "particle"
            ])

            particle.onUpdate(() => {
                if(isPaused){destroy(particle); return}
                particle.move(particle.velocity)
                particle.velocity = particle.velocity.scale(Math.pow(0.05, dt()))
            })
        }
    }
    
    function spawnText(position, textContent, colour){
        const textObject = add([
            anchor("center"),
            text(textContent, { 
                font: "jerseyo",
                size: 37 
            }),
            pos(position.x+Math.random()*20, position.y+Math.random()*20),  //Rand so numbers do not overlap (shotgun)
            color(colour || textColor),
            { visabilityStep: 1 },
        ])
        textObject.onUpdate(() => {
            if(isPaused){destroy(textObject); return}
            textObject.pos.y -= 100 * dt()  //Float upward (backwards coordinates)
            textObject.visabilityStep -= dt()   //Use deltatime() for smooth changes
            textObject.opacity = textObject.visabilityStep
        })
        wait(1, () => {
            destroy(textObject)
        })
    }

    function attackPlayer(damage){
        if(Math.random() < (player.dodge/(player.dodge+50))){   //Diminishing returns
            spawnText(player.pos, "Dodge!")
        }
        else{
            damage *= (1-(player.armor/(player.armor+50)))  //Diminishing returns
            damage = Math.floor(damage)
            if(damage <= 0){
                return
            }
            player.hp -= (damage)
            healthLabel.text = `Health: ${Math.floor(player.hp)}` //Update health label
            shake(damage)
            spawnParticles(player.pos, blasterSprite.angle, playerHitEffect)
            spawnText(player.pos, `-${damage}`, rgb(255, 0, 0))
            upgradeQuality = 1
            player.use(color(rgb(255, 0, 0)))
            wait(0.1, () => {
                player.use(color(rgb(255, 255, 255)))
            })
        }
    }

    function healPlayer(healValue){
        if(doubleHeal){healValue *= 2}
        if(player.hp == player.maxHP){return} //Return if full health
        if(player.maxHP - player.hp < healValue){     //If heal > hp missing
            spawnText(player.pos, `+${player.maxHP - player.hp}`, rgb(0, 255, 0))
            player.hp += (player.maxHP - player.hp) //Then heal missing hp, not more
        }
        else{
            spawnText(player.pos, `+${healValue}`, rgb(0, 255, 0))
            player.hp += (healValue)
        }
        healthLabel.text = `Health: ${player.hp}`
        player.use(color(rgb(0, 255, 0)))
        wait(0.1, () => {
            player.use(color(rgb(255, 255, 255)))
        })
    }


    function spawnCoin(xy){ //Argument cannot be "pos"
        const coin = add([
            sprite("coin"),
            anchor("center"),
            pos(xy.x+Math.random()*20, xy.y+Math.random()*20),  //Random variation to avoid stacking
            area({ collisionIgnore: ["enemy","ammo"], isSensor: true }),    //Enemies dont get stuck
            "coin", //For collision detection
            "object",
        ])
        onUpdate(() => {
            if(!isPaused && player.pos.dist(coin.pos) < coinMagnetDist){
                const direction = player.pos.sub(coin.pos).unit()  //Dir to player
                coin.move(direction.scale(coinMagForce/player.pos.sub(coin.pos).len()))    //Moves to player
            }
        })
    }

    function spawnTreasure(xy, difficulty){ //Argument cannot be "pos"
        const treasure = add([
            sprite("treasure"),
            scale(1.5),
            anchor("center"),
            pos(xy.x,xy.y),
            area({ collisionIgnore: ["enemy","ammo"], isSensor: true }),    //Enemies dont get stuck
            "treasure", //For collision detection
            "object",
            { coinsValue: 20*difficulty}    //Scales with diff
        ])
        let treasureEffectGenerator = loop(1, () => {
            if(!treasure.exists()){treasureEffectGenerator.cancel();return}
            else{spawnParticles(treasure.pos, 0, treasureEffect)}
        })
    }

   function spawnMushroom(x, y, difficulty){ //Argument cannot be "pos"
        const mushroom = add([
            sprite("mushroom"),
            anchor("center"),
            pos(x, y),
            area({ collisionIgnore: ["enemy","ammo"], isSensor: true }),    //Enemies dont get stuck
            "mushroom", //For collision detection with player
            "object",
            { healValue: 20*difficulty }
        ])
    }

    //Player code
    const player = add([
        //sprite(`${playerSprite}`),
        sprite("piskel"),
        scale(1.2),
        pos(maxX/2, maxY/2),
        area(),
        anchor(vec2(0,0.2)),
        body(),
        color(255, 255, 255),
        health(100),
        opacity(1),
        "player",   //For collision detection
        "object",
        //For easy OOP traits/ trackers below
        { speed: 400, recoil: vec2(0, 0), momentum: vec2(0,0), cooldown: 0, dodge: 0, regenValue: 0, armor: 0, passiveCoin: 0 },
    ])
    
    let playerAnimation = "idle"
    let facingLeft = false
    player.play(playerAnimation)
    
    player.onCollide("coin", (coin) => {
        destroy(coin)
        if(doubleCoins){coins++}
        coins++
        coinsLabel.text = `Coins: ${coins}`
        document.getElementById("coinsCount").textContent = coins   //Update coins in HTML
    })

    player.onCollide("treasure", (treasure) => {
        destroy(treasure)
        if(doubleCoins){coins += treasure.coinsValue}
        coins += treasure.coinsValue    //Worth more coins
        coinsLabel.text = `Coins: ${coins}`
        document.getElementById("coinsCount").textContent = coins   //Update coins in HTML
        spawnParticles(player.pos, blasterSprite.angle, treasureFoundEffect)
        spawnText(player.pos, "Treasure Found!", rgb(255, 255, 0))
    })

    player.onCollide("mushroom", (mushroom) => {
        if(player.hp >= player.maxHP){    //If player not missing health
            spawnText(player.pos, "+0", rgb(0, 255, 0))
            player.use(color(rgb(0, 255, 0)))
            wait(0.2, () => {
                player.use(color(rgb(255, 255, 255)))
            })
        }
        healPlayer(Math.floor(mushroom.healValue))
        destroy(mushroom)
    })

    const blasterSprite = add([
        sprite("blaster"),
        pos(player.pos),
        anchor("left"),   //Close to player
        body(),
        rotate(0),
        area({ collisionIgnore: ["object"],}),
        "object"
        //scale(0.2) //only for large sprites or could use .use(scale(0.2))
    ])

    const crosshairSprite = add([
        sprite("crosshair"),
        pos(mousePos()),
        anchor("center"),   //Close to player
    ])

    //Constructor below
    //beamSpeed, beamColor, beamDamage, magSize, beamsFired, spread, recoilForce, reloadTime, isFullAuto = false, fireRate = 100, penetration = 0, critChance
    let sparkBlaster = new BeamGadget(1000, rgb(0, 0, 0), 55, 6, 1, 3, 1000, 1, false, 200, 0, 0.5)
    sparkBlasterGlobal = sparkBlaster
    let blastBlaster = new BeamGadget(700, rgb(0, 0, 0), 20, 2, 8, 15, 4000, 1.5, false, 100, 1, 0)
    blastBlasterGlobal = blastBlaster
    let cyclerBlaster = new BeamGadget(800, rgb(0, 0, 0), 10, 30, 1, 5, 1000, 2, true, 70, 4, 0.3)
    cyclerBlasterGlobal = cyclerBlaster

// Charge-Up Rail Laser
const chargeBlaster = new BeamGadget(
    0,
    rgb(255, 50, 50),
    40,
    5,
    1,
    0,
    180,
    2.0,
    false,
    0,
    99,
    0.15, 
    { // c
        minChargeTime: 0.7, // Must hold at least 0.7s to fire
        maxChargeTime: 2.0, // Reaches max damage at 2.0s
        maxChargeMult: 2.5, // Deals 2.5x damage (100 dmg) at full charge
        laserLength: 1200,
        maxLaserWidth: 28
    }
)
chargeBlasterGlobal = chargeBlaster

    //Fit sprites indivisually since they are different sizes
    const selectedGadgetName = selectedGadget || "Spark"
    if(selectedGadgetName=="Blast"){
        gadgetGlobal = blastBlasterGlobal
        blasterSprite.use(sprite("blast"))
        blasterSprite.use(scale(2))
        blasterSprite.use(anchor("center"))
        beamTrailEffect.count = 1
    }
    if(selectedGadgetName=="Cycler"){
        gadgetGlobal = cyclerBlasterGlobal
        blasterSprite.use(sprite("cycler"))
        blasterSprite.use(scale(2))
        blasterSprite.use(anchor("center"))
        muzzelEffect.count = 2
        muzzelEffect.colors = [rgb(150, 234, 255), rgb(40, 133, 255), rgb(20, 59, 255)]
        beamTrailEffect.count = 1
        beamTrailEffect.colors = [rgb(150, 234, 255), rgb(40, 133, 255), rgb(20, 59, 255)]
    }
    if(selectedGadgetName=="Charge"){
        gadgetGlobal = chargeBlaster
        blasterSprite.use(sprite("charge"))
        blasterSprite.use(scale(1.6))
        blasterSprite.use(anchor("center"))
        muzzelEffect.count *= 3
        muzzelEffect.colors = [rgb(255, 0, 0), rgb(213, 15, 15), rgb(200, 200, 200)]
        muzzelEffect.minSpeed -= 100
        muzzelEffect.maxSpeed += 200
        beamTrailEffect.count = 1
    }
    if(selectedGadgetName=="Spark"){
        gadgetGlobal = sparkBlasterGlobal
        muzzelEffect.colors = [rgb(255, 255, 31), rgb(218, 218, 218), rgb(236, 236, 236)]
        beamTrailEffect.count = 1
    }
    else{blasterSprite.use(sprite("Spark"))}

    //Initialize labels
    const coinsLabel = add([
        text(`Coins: ${coins}`, { 
            font: "jerseyo",
            size: 40 
        }),
        anchor("right"),
        pos(0, 0),
        color(textColor),
    ])
    const hintLabel = add([
        text("", { 
            font: "jerseyo",
            size: 32 
        }),
        anchor("center"),
        pos(0, 0),
        color(textColor),
    ])
    const ammoLabel = add([
        text(`${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`, { 
            font: "jerseyo",
            size: 32 
        }),
        anchor("top"),
        pos(0, 0),
        color(textColor),
    ])
    const healthLabel = add([
        text(`Health: ${player.hp}`, { 
                font: "jerseyo",
                size: 40
            }),
        anchor("left"),
        pos(0, 0),
        color(textColor),
    ])
    const controlsLabel = add([
        text("Click to fire", { 
            font: "jerseyo",
            size: 32 
        }),
        anchor("center"),
        pos(0, 0),
        color(textColor),
    ])
    const roundLabel = add([
        text("", { 
            font: "jerseyo",
            size: 65 
        }),
        anchor("center"),
        pos(0, 0),
        color(textColor),
        opacity(1)
    ])
    const specialRoundLabel = add([
        text("", { 
            font: "jerseyo",
            size: 40 
        }),
        anchor("center"),
        pos(0, 0),
        color(textColor),
    ])

    //Add health bar and text for boss name
    let bossHealthBar = add([
        rect(100, 30),
        outline(4, rgb(0, 0, 0)),
        pos(0, 0),
        anchor("center"),
        color(255, 0, 0),
        opacity(0),
        { initialWidth: 100 }
    ])
    let bossHealthText = add([
        text("big boss error", {
            font: "jerseyo",
            size: 65
        }),
        pos(0, 0),
        anchor("center"),
        color(255, 255, 255),
        opacity(0)
    ])

    //Bosses
    let glady = {
        bossName: "Glady the Stabby",
        bossSprite: "glady",
        bossHealth: 1500,
        bossSpeed: 140,
        bossDamage: 20,
        bossMaxMainAttackCooldown: 2,
        mainAttack(boss, player){
            let direction = boss.pos.sub(player.pos).unit()
            player.momentum = player.momentum.add(direction.scale(24000)) //Add momentum vector scaling with speed
            spawnParticles(player.pos, direction.angle(), pullEffect)

        }
    }

    let pumpka = {
        bossName: "Pumpka the Haunting",
        bossSprite: "pumpka",
        bossHealth: 1200,
        bossSpeed: 100,
        bossDamage: 15,
        bossMaxMainAttackCooldown: 1.5,
        mainAttack(boss, player){
            let baseDir = playerPredictedPos.sub(boss.pos).unit()
            let spread = 30
            for(let i=0; i<5; i++){
                let angle
                angle = baseDir.angle() + (i*(spread/5))-(spread/2)
                const direction = Vec2.fromAngle(angle)
                const projectile = add([
                    pos(boss.pos), sprite("enemyBullet"),
                    area({ collisionIgnore: ["dash","beam"], isSensor: true }), anchor("center"),
                    color(255, 20, 20), "enemyBeam", "object",
                    //Projectile speed scales with difficulty
                    { speed: Math.max(350, boss.speed*0.5) , dir: direction.unit() },
                    offscreen({ destroy: true, distance: 1000 }),   //Save memory
                ])
                projectile.onUpdate(() => {if(!isPaused){projectile.move(projectile.dir.scale(projectile.speed))}})
                spawnParticles(boss.pos, angle, enemyBeamEffect)
                projectile.onCollide("player", (player) => {
                    attackPlayer(Math.round(boss.enemyDamage/5)*2)
                    destroy(projectile)
                })
            }
        }
    }

    let skuller = {
        bossName: "Skuller the Summoner",
        bossSprite: "skuller",
        bossHealth: 1000,
        bossSpeed: 100,
        bossDamage: 10,
        bossMaxMainAttackCooldown: 5,
        mainAttack(boss, player){
            for (let i = 0; i < 5; i++){
                const angle = (i / 5) * Math.PI * 2
                const radius = 300
                const offset = vec2(Math.cos(angle) * radius, Math.sin(angle) * radius)
                const target = player.pos.add(offset)
                //Difficulty should increase for summons or scaling will fail
                createEnemy(target.x, target.y, boss.difficulty)
                spawnParticles(target, 0, skullerSummonEffect)
            }
        }
        /*mainAttack(boss, player){
            for (let i = 0; i < 5; i++){
                const angle = (i / 5) * Math.PI * 2
                const radius = 300
                const offset = vec2(Math.cos(angle) * radius, Math.sin(angle) * radius)
                const target = player.pos.add(offset)
                //Difficulty should increase for summons or scaling will fail
                let enemy = createEnemy(target.x, target.y, boss.difficulty)
                enemy.color = rgb(0, 97, 8)
                spawnParticles(enemy.pos, 0, skullerSummonEffect)
            }
        }*/
    }

    let flowy = {
        bossName: "Flowy the Floral",
        bossSprite: "flowy",
        bossHealth: 1500,
        bossSpeed: 95,
        bossDamage: 10,
        bossMaxMainAttackCooldown: 4,
        mainAttack(boss, player){
            //Less damage cause guaranteed hit
            attackPlayer(boss.enemyDamage/2)
            boss.hp += boss.enemyDamage*30
            bossHealthBar.color = rgb(0, 255, 0)
            wait(0.1, () => {
                bossHealthBar.color = rgb(255, 0, 0)
            })
            spawnParticles(boss.pos, 0, flowyHealEffect)
        }
    }

    let beantle = {
        bossName: "Beantle the Poisonous",
        bossSprite: "beantle",
        bossHealth: 1500,
        bossSpeed: 120,
        bossDamage: 10,
        bossMaxMainAttackCooldown: 3,
        mainAttack(boss, player){
            let eggTimer = 1    //Time for egg to crack
            let poisonTimer = 6 //Time for poison to dissipate
            const egg = add([
                sprite("egg"), anchor("center"), pos(boss.pos),
                opacity(), "boss", "object",    //Uses boss tag for cleanup in endRound()
            ])
            wait(eggTimer, () => {
                if(!egg.exists()){return}
                egg.use(sprite("eggCracked"))
                egg.use(lifespan(0, { fade: poisonTimer }),)
                let poisonMist = add([
                    circle(400), color(0, 200, 0), anchor("center"), pos(egg.pos),
                    area({ collisionIgnore: ["enemy", "ammo"], isSensor: true }),
                    lifespan(0, { fade: poisonTimer }), opacity(0.5), "boss", "object",
                ])
                let poisonTick = loop(0.5, () => {  //Tick every 0.5 sec for dmg
                    if(!poisonMist.exists()){poisonTick.cancel();return}
                    if(player.exists() && poisonMist.isColliding(player)){attackPlayer(Math.round(boss.enemyDamage/2))}
                    spawnParticles(poisonMist.pos, 0, beantlePoisonEffect)
                })
                wait(poisonTimer, () => {destroy(egg); destroy(poisonMist)})
            })
        }
    }

    let marroc = {
        bossName: "Marroc the Magician",
        bossSprite: "marroc",
        bossHealth: 1300,
        bossSpeed: 110,
        bossDamage: 13,
        bossMaxMainAttackCooldown: 3.3,
        mainAttack(boss, player){
            spawnParticles(boss.pos, 0, marrocTeleportEffect)
            boss.pos.x = rand(minX + 100, maxX - 100)
            boss.pos.y = rand(minY + 100, maxY - 100)
            spawnParticles(boss.pos, 0, marrocTeleportEffect)
        }
    }

    let zombean = {
        bossName: "Zombean the Hungry",
        bossSprite: "zombean",
        bossHealth: 1800,
        bossSpeed: 100,
        bossDamage: 15,
        bossMaxMainAttackCooldown: 5,
        mainAttack(boss, player){
            let bean = add([
                sprite("bean"), anchor("center"), health(5),
                pos(rand(minX + 100, maxX - 100), rand(minY + 100, maxY - 100)),
                area({ collisionIgnore: ["ammo", "player"], isSensor: true }),
                opacity(), "bean", "object", "enemy"
            ])
            bean.onUpdate(() => {
                if(!isPaused){
                    const direction = boss.pos.sub(bean.pos).unit()
                    bean.move(direction.scale(250))
                }
            })
            let beanEffectGenerator = loop(0.5, () => {  //Tick every 0.5 sec for dmg
                if(!bean.exists()){beanEffectGenerator.cancel();return}
                spawnParticles(bean.pos, 0, hitEffect)
            })
            bean.on("death", () => {
                addKaboom(bean.pos); shake(8); destroy(bean)
            })
            boss.onCollideUpdate("bean", (bean) => {
                destroy(bean)
                boss.hp += 500 * boss.difficulty
                bossHealthBar.color = rgb(0, 255, 0)
                wait(0.1, () => {
                    bossHealthBar.color = rgb(255, 0, 0)
                })
                spawnParticles(boss.pos, 0, flowyHealEffect)
            })
        }
    }

    let resal = {
        bossName: "Resal the ",
        bossSprite: "resal",
        bossHealth: 1300,
        bossSpeed: 110,
        bossDamage: 13,
        bossMaxMainAttackCooldown: 3.3,
        mainAttack(boss, player){
            //Boss that shoots lasers from random spots. 
            //Lasers flash before firing
            let laser = add([

            ])
        }
    }

let lenva = {
    bossName: "Lenva the Blinding",
    bossSprite: "lenva", // Replace with your sprite name
    bossHealth: 1400,
    bossSpeed: 120,
    bossDamage: 25,
    bossMaxMainAttackCooldown: 1.5,
    mainAttack(boss, player) {
        let targetAngle = player.pos.sub(boss.pos).angle()
        let laserLength = 1200
        let maxLaserWidth = 48


        let laser = add([
            rect(laserLength, 6),
            pos(boss.pos),
            anchor("left"),
            rotate(targetAngle),
            color(255, 50, 50),
            opacity(0.4),
            z(10),
            {
                flashTimer: 0,
                hasHitPlayer: false,
            }
        ])

        //Tween the warning beam slightly wider before firing
        tween(
            laser.height,
            14,
            0.8,
            (val) => laser.height = val,
            easings.easeOutQuad
        )

        //Use onUpdate and dt() to animate the white flashing and lock position to boss
        laser.onUpdate(() => {
            //Keep the laser anchored to the boss if the boss moves
            laser.pos = boss.pos

            if(!laser.isFiring){
                laser.flashTimer += dt()
                laser.angle = player.pos.sub(boss.pos).angle()
                
                //Rapidly alternate between red and white using a sine wave
                if(Math.sin(laser.flashTimer * 35) > 0){
                    laser.color = rgb(255, 255, 255) //Flash white
                    laser.opacity = 0.85
                }
                else{
                    laser.color = rgb(255, 50, 50) // Back to red
                    laser.opacity = 0.35
                }
            }
        })


        wait(0.7, () => {
            if(!laser.exists()){return}

            laser.isFiring = true
            laser.color = rgb(255, 255, 255)
            laser.opacity = 1
            wait(0.25, () => {
                // Add collision area now that the beam is active
                laser.use(area({isSensor: true}))

                // Check collision with player during the active blast
                laser.onCollide("player", (player) => {
                    if(!laser.hasHitPlayer){
                        attackPlayer(boss.enemyDamage)
                    }
                })

                // Tween the beam expanding to full width, then shrinking away
                tween(
                    laser.height,
                    maxLaserWidth,
                    0.1,
                    (val) => laser.height = val,
                    easings.easeOutBack
                ).then(() => {
                    // Shrink width and fade out after impact
                    tween(
                        laser.height,
                        0,
                        0.25,
                        (val) => laser.height = val,
                        easings.easeInQuad
                    ).then(() => {
                        destroy(laser)
                    })
                })
            })
        })
    }
}


    let bosses = [glady, pumpka, skuller, flowy, beantle, marroc, lenva]
    //let bosses = [lenva]
    let boss = false

    function spawnEnemy(difficulty, boss){
        const x = rand(minX + 40, maxX - 40)    //Within map, not on outer walls
        const y = rand(minY + 40, maxY - 40)
        let spawnMarkerSprite = "spawnMarker"
        if(boss !== false){
            spawnMarkerSprite = "spawnMarker"//"bossSpawnMarker"
        }
        const marker = add([
            pos(x, y),
            sprite(`${spawnMarkerSprite}`),
            opacity(0.75),
            "spawnMarker",
        ])
        wait(1.25, () => {
            //Check game is still in progress
            if(marker.exists()) destroy(marker)
            if(!isPaused && player.exists() && !roundComplete){
                if(boss !== false){createBoss(x, y, difficulty, boss)}
                else{createEnemy(x, y, difficulty)}
            }
        })
    }

    function createBoss(x, y, difficulty, bossData){
        //Initial stats scale with diff
        let enemySprite = `${bossData.bossSprite}`
        let enemyHealth = bossData.bossHealth * difficulty
        let enemySpeed = bossData.bossSpeed
        let enemyDamage = bossData.bossDamage * difficulty
        let maxMainAttackCooldown = bossData.bossMaxMainAttackCooldown
        let mainAttack = bossData.mainAttack
        let scaleVal = 2
        //Uses both a normal melee attack and also a special which can be stored in the boss data.
        //This requires 2 in object timers and 1 or 2 boss data attributes depending
        //on if you want to decide the regular attack speed of a boss.

        boss = add([
            sprite(`${enemySprite}`),
            pos(x, y),
            area({ collisionIgnore: ["dash"]}), //Cant hit player when dashing
            anchor("center"),
            body(),
            health(enemyHealth),
            color(),
            scale(scaleVal),
            "enemy","boss",
            "object",
            "dash", //Enemies dont collide using player dash tag
            //OOP stat tracking for easy coding later
            { speed: enemySpeed, enemyDamage, attackCooldown: 0.5, mainAttackCooldown: 1, maxMainAttackCooldown, mainAttack, difficulty },
        ])


        boss.onUpdate(() => {
            if(!isPaused){
                let direction = player.pos.sub(boss.pos).unit()
                if(boss.pos.dist(player.pos) > 300){
                    direction = playerPredictedPos.sub(boss.pos).unit()
                }
                if(boss.mainAttackCooldown <= 0){  //If cooldown over then shoot
                    boss.mainAttack(boss, player)
                    boss.mainAttackCooldown = boss.maxMainAttackCooldown
                }
                boss.move(direction.scale(boss.speed))
                boss.attackCooldown -= dt()
                boss.mainAttackCooldown -= dt()

                //Flip enemies if facing wrong direction
                let facingLeft = direction.x < 0
                boss.flipX = facingLeft  
            }
        })
        
        //Collision with enemy
        boss.onCollideUpdate("player", (player) => {
            if(boss.attackCooldown > 0){
                return
            }
            attackPlayer(boss.enemyDamage)
            boss.attackCooldown = 0.5
        })

        boss.on("death", () => {
            addKaboom(boss.pos)
            shake(16)
            spawnTreasure(boss.pos, difficulty)
            roundLabel.opacity = 1
            bossHealthBar.opacity = 0; bossHealthText.opacity = 0
            destroy(boss)
            boss = false
            enemiesDied++
            //Update stats if new highscore
            if(enemiesDied > highestEnemiesDied){highestEnemiesDied = enemiesDied}
            //Check if not killed by endRound() cleanup
            if(!roundComplete){revealLore(`${bossData.bossSprite}Lore`)}
        })
        return boss
    }

    function createEnemy(x, y, difficulty){
        //Initial stats scale with diff
        let enemySprite = "ghosty"
        let enemyHealth = 35 * difficulty
        let enemySpeed = Math.max(150, 150 * difficulty * 0.2)
        let enemyType = "chaser"
        let randColor = rgb(Math.random() * 255 + 100, Math.random() * 100 + 100, Math.random() * 100 + 100)
        let maxAttackCooldown = 2
        let enemyDamage = Math.round(2*difficulty)
        let coinsDropped = Math.ceil(0.5*difficulty)

        //Special enemies
        if(Math.random() < 0.25 && !allShooters || allChargers){
            enemySprite = "bag"
            enemyType = "charger"
            enemySpeed *= 1.2
            enemyHealth *= 1.3
            maxAttackCooldown = 1.5
            enemyDamage *= 1.5
        }
        else if(Math.random() < 0.25 && !allChargers || allShooters){
            enemySprite = "dino"
            enemyType = "shooter"
            enemySpeed *= 0.7
            enemyHealth *= 0.7
            maxAttackCooldown = 3
            enemyDamage *= 2
        }
        else if(Math.random() < 0.17){
            enemySprite = "ghostiny"
            enemyType = "chaser"
            enemySpeed *= 1.5
            enemyHealth *= 0.5
            maxAttackCooldown = 2
        }
        else if(Math.random() < 0.20){
            enemySprite = "gigagantrum"
            enemyType = "tracker"
            enemySpeed *= 1.5
            enemyHealth *= 2.5
            enemyDamage *= 2.5
            coinsDropped *= 1.5
        }
        else if(Math.random() < 0.05){
            enemySprite = "moneyBag"
            enemyType = "wanderer"
            enemySpeed *= 2
            enemyHealth *= 0.7
            coinsDropped *= 5
        }

        const enemy = add([
            sprite(`${enemySprite}`),
            pos(x, y),
            area({ collisionIgnore: ["dash"]}), //Cant hit player when dashing
            anchor("center"),
            body(),
            health(enemyHealth),
            color(randColor),
            "enemy",    //For collision detection
            "object",
            "dash", //Enemies dont collide using player dash tag
            //OOP stat tracking for easy coding later
            { speed: enemySpeed, enemyType, attackCooldown: 0.5, maxAttackCooldown, chargeDirection: null, chargeTimer: 0, colorRGB: randColor, enemyDamage, coinsDropped },
        ])

        enemy.on("death", () => {
            addKaboom(enemy.pos)
            shake(8)
            for(let i=0; i<Math.round(enemy.coinsDropped); i++){spawnCoin(enemy.pos)}
            destroy(enemy)
            enemiesDied++
            upgradeQualityBoost()
            if(enemiesDied > highestEnemiesDied){highestEnemiesDied = enemiesDied}  //Update stats if new highscore
        })
        return enemy
    }

    function upgradeQualityBoost(){
        let originalUpgradeQuality = upgradeQuality
        upgradeQuality += 0.05
        upgradeQuality.toFixed(2)
        //if(upgradeQuality >= 1.5 && originalUpgradeQuality < 1.5){spawnText(player.pos, ``)}
        //else if(upgradeQuality >= 1.2 && originalUpgradeQuality < 1.2){spawnText(player.pos, ``)}
        //else if(upgradeQuality > 1 && originalUpgradeQuality == 1){spawnText(player.pos, `One dead`)}

    }

    function endRound(){
        roundComplete = true
        isPaused = true
        //Reset conditions
        destroyAll("beam")
        destroyAll("enemyBeam")
        destroyAll("coin")
        destroyAll("enemy")
        boss = false
        roundLabel.opacity = 1
        bossHealthBar.opacity = 0; bossHealthText.opacity = 0
        destroyAll("spawnMarker")
        destroyAll("mushroom")
        destroyAll("particle")
        document.getElementById("upgradeQuality").textContent = `Upgrade Quality: ${upgradeQuality.toFixed(2)}x`
        document.getElementById('upgradePrice').textContent = `Upgrade will cost ${upgradesPurchased*upgradeCostIncrease} coins`
        document.getElementById("coinsCount").textContent = `Coins: ${Math.floor(coins).toFixed(0)}`
        resetInputs()   //Avoid sticky key behaviour
        player.play("idle")
        playerAnimation = "idle"
        isRoundSpecial = false
        doubleCoins = false
        doubleHeal = false
        extraSpeed = false
        doubleEnemies = false
        doubleDifficulty = false
        allChargers = false
        allShooters = false
        roundLabel.text = ``
        roundLabel.color = rgb(255, 255, 255)
        specialRoundLabel.text = ``
        controlsLabel.text = `Click to continue with upgrade`

        let upgradeStrings = [
            "damage","capacity","speed","penetration","lifeSteal","crit",
            "dodge","health","regen","armor","passiveCoin","coinMagnet"
        ]
        document.getElementById('chosenUpgrade').textContent = 'No upgrade chosen'
        document.getElementById('upgradePurchase').style.display = 'none'
        document.querySelectorAll('#upgradeOptions button').forEach((button) => {
            button.setAttribute('selectedButton', "false")
        })
        //Hide all upgrades
        for(let i=0; i<upgradeStrings.length; i++){
            document.getElementById(`${upgradeStrings[i]}Upgrade`).style.display = "none"
        }
        let randomUpgrades = []
        let randomUpgradeNum = -1
        while(randomUpgrades.length != 4){  //Find random 4 numbers
            randomUpgradeNum = Math.floor((Math.random()*upgradeStrings.length))
            if(!randomUpgrades.includes(randomUpgradeNum)){randomUpgrades.push(randomUpgradeNum)}   //Only allow new numbers
        }
        //Show the random 4 upgrades
        for(let i=0; i<randomUpgrades.length; i++){
            document.getElementById(`${upgradeStrings[randomUpgrades[i]]}Upgrade`).style.display = "flex"
        }
        websiteGoTo('upgrade')
        onMousePress(() => prepareStart())
    }

    function prepareStart(){
        if(isPaused){
            isPaused = false
            coinsLabel.text = `Coins: ${coins}`
            controlsLabel.text = ``
            upgrade()
            upgradeQuality = 1

            //Heal if missing hp
            //if(player.hp != player.maxHP){
                //healPlayer(player.maxHP - player.hp)
                
                //player.hp += (player.maxHP - player.hp)
                //healthLabel.text = `Health: ${Math.floor(player.hp)}` //Update health label
            //}
            player.hp = player.maxHP
            healthLabel.text = `Health: ${Math.round(player.hp)}` //Update health label

            let nextWaveTime = 5
            const clock = add([timer()])
            clock.loop(1, () => {
                if(!isPaused){
                    roundLabel.text = `Time until next wave: ${nextWaveTime}`
                    nextWaveTime = nextWaveTime - 1
                    if(nextWaveTime <= -1){ //If clock cycled completely
                        startRound()
                        destroy(clock)
                    }
                }
            })
        }
    }

    function upgrade(){
        if(upgradesToApply.length !== 0){
            //Reads array of upgrade numbers and loops for length of array
            //Remove each upgrade when complete
            let upgradesLength = upgradesToApply.length
            for(let i = 0; i<upgradesLength; i++){
                let nextUpgrade = upgradesToApply.pop()
                //Find and apply upgrade
                if(nextUpgrade==1){gadgetGlobal.beamDamage += Math.ceil(0.3*upgradeQuality*gadgetGlobal.beamDamage)}
                if(nextUpgrade==2){gadgetGlobal.magSize += Math.ceil(0.3*upgradeQuality*gadgetGlobal.magSize); ammoLabel.text = `${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`}
                if(nextUpgrade==3){player.speed += Math.ceil(0.3*upgradeQuality*player.speed)}
                if(nextUpgrade==4){gadgetGlobal.penetration += Math.floor(1*upgradeQuality)}
                if(nextUpgrade==5){gadgetGlobal.lifeSteal += 1 * upgradeQuality}
                if(nextUpgrade==6){gadgetGlobal.critChance += 0.07*upgradeQuality}
                if(nextUpgrade==7){player.dodge += 10*upgradeQuality}
                if(nextUpgrade==8){player.maxHP += Math.round(player.maxHP*0.25*upgradeQuality)}
                spawnText(player.pos, `${player.maxHP}`)
                if(nextUpgrade==9){player.regenValue += Math.floor(5*upgradeQuality)}
                if(nextUpgrade==10){player.armor += Math.floor(10*upgradeQuality)}
                if(nextUpgrade==11){player.passiveCoin += Math.floor(5*upgradeQuality)}
                if(nextUpgrade==12){
                    coinMagForce += Math.floor(coinMagForce*0.6*upgradeQuality)
                    coinMagnetDist += Math.floor(coinMagnetDist*0.8*upgradeQuality)
                }
            }
            let upgradeTexts = upgradeText.split(",")
            for (let i = 0; i < upgradesLength; i++){
                const angle = (i / upgradesLength) * Math.PI * 2
                const radius = 150
                const offset = vec2(Math.cos(angle) * radius, Math.sin(angle) * radius)
                spawnText(player.pos.add(offset), upgradeTexts[i], rgb(255, 242, 0))
            }
        }
        upgradeQuality = 1
        upgradesToApply = []
    }

    function spawnWave(time, waves, enemyNum, difficulty, boss){
        //Clocks loops every time argument amount of seconds
        //Bosses spawn first before clock starts
        //Every loop spawn enemies up to enemyNum

        /*for(let i=0; i<bosses; i++){
            spawnEnemy(difficulty, bosses[i])    //True means enemy is a boss
        }*/
        spawnEnemy(difficulty, boss)
        const clock = add([timer()])
        clock.loop(time, () => {
            if(roundComplete){destroy(clock)}
            else{
                for(let i=0; i<enemyNum; i++){
                    if(!isPaused && player.exists() && !roundComplete){spawnEnemy(difficulty, false)}
                }
            }
        })
    }

    let doubleCoins = false
    let doubleHeal = false
    let extraSpeed = false
    let doubleEnemies = false
    let doubleDifficulty = false
    let allChargers = false
    let allShooters = false

    //Maybe add this
    let allTrackers = false

    //Make functions for each special condition
    function doubleCoinsRound(){roundLabel.color = rgb(255, 191, 0); specialRoundLabel.text = `Double Coins!`; doubleCoins = true}
    function doubleHealRound(){roundLabel.color = rgb(89, 255, 0); specialRoundLabel.text = `Double Healing!`; doubleHeal = true}
    function extraSpeedRound(){roundLabel.color = rgb(0, 234, 255); specialRoundLabel.text = `Extra Speed!`; extraSpeed = true}
    function doubleEnemiesRound(){roundLabel.color = rgb(255, 111, 0); specialRoundLabel.text = `Double Enemies!`; doubleEnemies = true}
    function doubleDifficultyRound(){roundLabel.color = rgb(255, 0, 0); specialRoundLabel.text = `Double Difficulty!`; doubleDifficulty = true}
    function allChargersRound(){roundLabel.color = rgb(0, 255, 170); specialRoundLabel.text = `All Chargers!`; allChargers = true}
    function allShootersRound(){roundLabel.color = rgb(255, 0, 234); specialRoundLabel.text = `All Shooters!`; allShooters = true}


    
    //If special round, pick random index and run function
    const specialRounds = [
        doubleCoinsRound,
        doubleHealRound,
        extraSpeedRound,
        doubleEnemiesRound,
        doubleDifficultyRound,
        allChargersRound,
        allShootersRound,
    ]

    function startRound(){
        round++
        roundComplete = false
        //Decide round stats
        let enemyNum = Math.floor(2 + round * 1.5)
        let waves = Math.min(5, 1 + Math.floor(round / 3))
        let difficulty = 0.7 + round * 0.3
        difficulty *= diffLevel
        boss = false
        let bossName = "big boss placeholder name"
        //Mandatory boss fight every x rounds
        if(round % 3 == 0){
            boss = choose(bosses)
            isRoundSpecial = true
            roundLabel.opacity = 0
            bossHealthBar.opacity = 1; bossHealthText.opacity = 1
            bossHealthBar.width = boss.bossHealth*difficulty
            bossHealthBar.initialWidth = bossHealthBar.width
            bossName = boss.bossName
            bossHealthText.text = `${bossName}`
        }
        else if(Math.random() < 0.075){
            isRoundSpecial = true
            choose(specialRounds)() //Activate random special round function
        }

        if(doubleDifficulty){difficulty *= 2}
        if(doubleEnemies){enemyNum *= 2}
        
        spawnWave(3, waves, enemyNum, difficulty, boss)

        //Refresh mushrooms
        for(let i = 0; i<5; i++){
            spawnMushroom(rand(minX + 100, maxX - 100), rand(minY + 100, maxY - 100), difficulty)
        }
        //Clock to track how long round will last
        let roundTimer = (round*3+9)
        if(boss !== false){roundTimer = Math.round(roundTimer *= 2.5)}
        const roundClock = add([timer()])
        roundClock.loop(1, () => {
            if(!isPaused){
                if(roundComplete){destroy(roundClock)}
                else{
                    if(boss !== false){bossHealthText.text = `${bossName}: ${roundTimer}s`}
                    else{roundLabel.text = `Round ${round}: ${roundTimer}s`}
                    //Regen health
                    if(player.hp < player.maxHP && roundTimer % 2 == 0 && player.regenValue > 0){healPlayer(player.regenValue)}
                    roundTimer--
                    if(roundTimer <= -1){   //If clock done
                        destroy(roundClock)
                        coins += (player.passiveCoin*difficulty)    //Earn coins from upgrade
                        endRound()
                    }
                }
            }
        })
    }
    startRound()

    onUpdate(() => {
        for(const enemy of get("enemy")){   //For each enemy
            if(!enemy.exists() && !enemy.has("boss")){  //Check if enemy destroyed
                continue
            }
            if(!isPaused){
                //Enemy movement logic based on type
                let direction = player.pos.sub(enemy.pos).unit()

                if(enemy.enemyType === "tracker" && enemy.pos.dist(player.pos) > 150){
                    direction = playerPredictedPos.sub(enemy.pos).unit()
                }
                if(enemy.enemyType === "charger"){
                    if(enemy.chargeTimer <= 0){ //If cooldown over then start new charge
                        enemy.chargeDirection = direction
                        enemy.chargeTimer = 1.5
                    }
                    enemy.move(enemy.chargeDirection.scale(enemy.speed * 1.5))
                    enemy.chargeTimer -= dt()
                }
                else if(enemy.enemyType === "shooter"){
                    const distance = enemy.pos.dist(player.pos)
                    if(distance > 360){enemy.move(direction.scale(enemy.speed))}    //Move to player
                    else if(distance < 240){enemy.move(direction.scale(-enemy.speed))}  //Move away from player
                    if(enemy.attackCooldown <= 0){  //If cooldown over then shoot
                        const projectile = add([
                            pos(enemy.pos), sprite("enemyBullet"), area({ collisionIgnore: ["dash","beam"], isSensor: true }), color(255, 20, 20),
                            "enemyBeam", "object",
                            { speed: 300 , dir: direction },
                            offscreen({ destroy: true, distance: 1000 }),   //Save memory
                        ])
                        //Move to player by speed attribute value
                        projectile.onUpdate(() => {if(!isPaused){projectile.move(projectile.dir.scale(projectile.speed))}})
                        projectile.onCollide("player", (player) => {
                            attackPlayer(enemy.enemyDamage)
                            destroy(projectile)
                        })
                        enemy.attackCooldown = enemy.maxAttackCooldown
                    }
                }
                else if(enemy.enemyType === "wanderer"){
                    //Wander in random dir then change dir
                    if(enemy.chargeTimer <= 0){ //If cooldown over then start new charge
                        let randomPosition = pos(rand(minX + 100, maxX - 100), rand(minY + 100, maxY - 100))
                        enemy.chargeDirection = randomPosition.pos.sub(enemy.pos).unit()
                        enemy.chargeTimer = 1.5
                    }
                    enemy.move(enemy.chargeDirection.scale(enemy.speed))
                    enemy.chargeTimer -= dt()
                }
                else{
                    enemy.move(direction.scale(enemy.speed))
                }

                //Flip enemies if facing wrong direction
                let facingLeft = direction.x < 0
                enemy.flipX = facingLeft
            }
            enemy.attackCooldown -= dt()    //Cooldown changes by time passed
        }
    })

    //Collision with enemy
    onCollideUpdate("player", "enemy", (player, enemy) => {
        if(enemy.attackCooldown > 0 || enemy.enemyType == "shooter"){
            return
        }
        attackPlayer(enemy.enemyDamage)
        enemy.attackCooldown = 0.5
    })

    //Player controls
    player.onUpdate(() => {
        if(isPaused){ //Dont move if paused
            return
        }
        const dir = vec2(0, 0)  //Dir because normalised
        if(isKeyDown(controlBindings.left)){dir.x = -1}
        if(isKeyDown(controlBindings.right)){dir.x = 1}
        if(isKeyDown(controlBindings.up)){dir.y = -1}
        if(isKeyDown(controlBindings.down)){dir.y = 1}
        const unitVec = dir.unit()  //Vector normalisation (fixes diagonals)
        if(extraSpeed){player.move(unitVec.scale(player.speed*1.3))}
        player.move(unitVec.scale(player.speed))    //Moves in dir by speed every frame
        playerPredictedPos = player.pos.add(vec2(unitVec.scale(player.speed)))   //Predict player position for boss aiming
        //addKaboom(playerPredictedPos) //For tracking predicted pos

        //Animation logic
        if(dir.x !== 0 && !player.has("dash")){
            //Change direction to way player is moving
            facingLeft = dir.x < 0
            player.flipX = facingLeft
        }
        let nextAnimation
        if(player.has("dash")){
            //Slide while using dash
            nextAnimation = "slide"
        }
        else if(unitVec.len() > 0){nextAnimation = "run"}   //If moving with wasd then use run
        else{nextAnimation = "idle"}
        if(nextAnimation !== playerAnimation){  //Update animation if new one is set
            player.play(nextAnimation)
            playerAnimation = nextAnimation
        }

        //Player max coordinates (keep within the map)
        player.pos.x = Math.max(0, Math.min(player.pos.x, maxX - 32))
        player.pos.y = Math.max(0, Math.min(player.pos.y, maxY - 32))

        if(player.recoil && player.recoil.len() > 0){ //If recoil vector exists and is not zero
            const recoilDamping = 15
            const recoilStep = player.recoil.scale(1 - Math.exp(-recoilDamping * dt())) //Make recoil movement smooth
            player.move(recoilStep)
            player.recoil = player.recoil.sub(recoilStep)   //Reduce recoil vector by the amount moved
            if(player.recoil.len() < 1){  //Round recoil to 0 if small
                player.recoil = vec2(0, 0)  //Reset recoil vector to zero
            }
        }

        //Use same system for momentum
        if(player.momentum && player.momentum.len() > 0){
            const momentumDamping = 3	//Lower damping for further movement
            const momentumStep = player.momentum.scale(1 - Math.exp(-momentumDamping * dt()))	//Momentum code for separate attribute
            player.move(momentumStep)
            player.momentum = player.momentum.sub(momentumStep)
            if(player.momentum.len() < 1){
                player.momentum = vec2(0, 0)
            }
        }
        if(isRoundSpecial && roundComplete == false){shake(0.1)}

        player.cooldown -= dt()

    })

    onMousePress("left", () => {
        if(isPaused || gadgetGlobal.isFullAuto){
            return
        }
        if(gadgetGlobal.fireWeapon()){    //Zap once per click for semi-auto gadgets
            ammoLabel.text = `${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`
        }
        controlsLabel.text = `` //Click to zap hint hidden
        hintLabel.text = ``
    })

    onMouseDown("left", () => {
        if(isPaused || (!gadgetGlobal.isFullAuto && !gadgetGlobal.isChargeWeapon)){
            return
        }
        mouseDown = true
        //if(gadgetGlobal.isReloading){ammoLabel.text = "Reloading!"}
    })

    onMouseRelease(() => {
        mouseDown = false
    })

    /*
    function teleport(xy){player.pos = xy}
    function healAbility(){healPlayer(99999999999999999)}
    function explode(xy){
        for (const enemy of get("enemy")){
            if(enemy.pos.dist(xy) < 100 && enemy.exists()){enemy.hurt(9999999); spawnText(enemy.pos, "Bang!")}
        }
    }*/

    /*onMousePress("right", () => {
        const aimMarker = add([
            pos(toWorld(mousePos())),
            circle(20),
            color(250,250,250),
            opacity(0.5)
        ])
        aimMarker.onUpdate(() => {
            aimMarker.pos = toWorld(mousePos())
        })
        onMouseRelease("right", () => {
            //explode(toWorld(mousePos()))
            destroy(aimMarker)
        })
    })*/

    onUpdate(() => {
        if(mouseDown && gadgetGlobal.isFullAuto && !isPaused){    //Use full auto every frame if true
            if(gadgetGlobal.fireWeapon()){    //Automatic zapping while held down
                ammoLabel.text = `${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`
            }
            controlsLabel.text = ``
        }
    })
    onKeyPress(controlBindings.dash, () => {
        if(!isPaused && player.cooldown <= 0){
            const dashDirection = toWorld(mousePos()).sub(player.pos).unit()    //Mouse dir from player
            player.momentum = player.momentum.add(dashDirection.scale(80*player.speed)) //Add momentum vector scaling with speed
            if(dashDirection.x !== 0){
                //For flipping sprite
                facingLeft = dashDirection.x < 0
                player.flipX = facingLeft
            }
            player.cooldown = 1.5
            player.play("slide")
            playerAnimation = "slide"
            player.tag("dash")
            player.use(opacity(0.5))
            spawnText(player.pos, "Dash")
            spawnParticles(player.pos, dashDirection.angle(), dashEffect)
            //Dash for 0.3 seconds with collision ingore tag
            wait(0.3, () => {
                player.untag("dash")
                player.use(opacity(1))
            })
        }
    })

    onUpdate(() => {
        if(gadgetGlobal && gadgetGlobal.updateReload){
            gadgetGlobal.updateReload(dt())
            if(gadgetGlobal.isReloading){
                //Update ammo label to show reload timer
                ammoLabel.text = `${gadgetGlobal.reloadTimer.toFixed(1)}s`
            }
            else if(ammoLabel.text.endsWith("s")){
                //If reload done then update ammo label
                ammoLabel.text = `${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`
            }
        }
    })







onUpdate(() => {
    if (isPaused) return

    if (mouseDown) {
        if (gadgetGlobal.isChargeWeapon) {
            // Start charging on initial press, then tick the charge timer while held
            if (!gadgetGlobal.isCharging) {
                gadgetGlobal.startCharge()
            }
            else{
                gadgetGlobal.updateCharge(dt())
                spawnText
            }
            controlsLabel.text = ``
        } 
        else if (gadgetGlobal.isFullAuto) {
            if (gadgetGlobal.fireWeapon()) {
                ammoLabel.text = `${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`
            }
            controlsLabel.text = ``
        }
    }
})

// Release mouse button to fire the charged laser
onMouseRelease("left", () => {
    if (isPaused) return
    if (gadgetGlobal.isChargeWeapon && gadgetGlobal.isCharging) {
        if (gadgetGlobal.releaseCharge()) {
            ammoLabel.text = `${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`
        }
    }
})
    onKeyPress(controlBindings.reload, () => {
        if(gadgetGlobal.reload()){ //If successful
            ammoLabel.text = `${gadgetGlobal.reloadTimer.toFixed(1)}s`
            spawnText(player.pos, "Reload")
        }
        else if(gadgetGlobal.isReloading){
            //Cancel reload if press button again
            ammoLabel.text = `${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`
            gadgetGlobal.isReloading = false
            spawnText(player.pos, "Nevermind")
        }
        //else{ammoLabel.text = `Magazine full`}
        ammoLabel.text = `${gadgetGlobal.ammoInMag}/${gadgetGlobal.magSize}`
    })

    onKeyPress("b", () => {
        //Used for testing text and sound output
        spawnText(player.pos, blabber())
        burp()
    })

    player.onUpdate(() => { 
        //Camera follows point between player and mouse cursor
        const mouseWorldPos = toWorld(mousePos())
        const targetPos = player.pos.add(mouseWorldPos).scale(0.5)
        camPos(targetPos)

        //Make labels stay relative to camera
        toWorld(camPos())   //Set world origin to camPos()
        crosshairSprite.pos = toWorld(mousePos())
        coinsLabel.pos = camPos().add(vec2(width()/2 - 20, height()/2 - 30))
        ammoLabel.pos = toWorld(mousePos().add(vec2(0, 30)))
        healthLabel.pos = camPos().add(vec2(-width()/2 + 20, height()/2 - 30))
        hintLabel.pos = camPos().add(vec2(0, -height()/2 + 90))
        controlsLabel.pos = camPos().add(vec2(0, -height()/2 + 200))
        specialRoundLabel.pos = camPos().add(vec2(0, -height()/2 + 120))
        roundLabel.pos = camPos().add(vec2(0, -height()/2 + 60))

        if(boss !== false){
            bossHealthText.pos = camPos().add(vec2(0, -height()/2 + 60))
            bossHealthBar.pos = camPos().add(vec2(0, -height()/2 + 110))
            bossHealthBar.width = (boss.hp/bossHealthBar.initialWidth)*(width()-300)
        }

        const diff = mouseWorldPos.sub(player.pos)
        let angle = Math.atan2(diff.y, diff.x)*(180/Math.PI)    //Convert to degrees
        blasterSprite.angle = angle
        blasterSprite.pos = player.pos.add(Vec2.fromAngle(angle).scale(30))
        let facingLeft = diff.x < 0
        blasterSprite.flipY = facingLeft
    })

    let deathScreenShown = false
    function showDeathScreen(result){   //Round reached
        if(deathScreenShown){
            return
        }
        deathScreenShown = true
        isPaused = true
        roundComplete = true
        gameQuestions = false

        setCursor("default")

        add([
            rect(width(), height()),
            pos(camPos()),
            anchor("center"),
            color(rgb(0, 0, 0)),
            opacity(0.8),
        ])
        add([
            text(`Round: ${round}`, { 
                font: "jerseyo",
                size: 65 
            }),
            anchor("center"),
            pos(camPos().add(vec2(0, -height()/2 + 60))),
            color(textColor),
        ])
        const backBtn = add([
            rect(240, 70, { radius: 8 }),
            pos(camPos()),
            area(),
            scale(1),
            anchor("center"),
            outline(4),
            color(220, 220, 220),
        ])
        backBtn.add([
            text(`MENU`, { 
                font: "jerseyo",
                size: 50 
            }),
            anchor("center"),
            color(255, 255, 255),
        ])
        backBtn.onHoverUpdate(() => {
            backBtn.color = rgb(200, 200, 200)
            backBtn.use(scale(1.1))
            setCursor("pointer")
        })
        backBtn.onHoverEnd(() => {
            backBtn.use(scale(1))
            backBtn.color = rgb(220, 220, 220)
            setCursor("default")
        })
        backBtn.onClick(() => {
            websiteGoTo("menu")
            go("startButton")
        })

        const resetBtn = add([
            rect(240, 80, { radius: 8 }),
            pos(camPos().x, camPos().y + 100),
            area(),
            scale(1),
            anchor("center"),
            outline(4),
            color(220, 220, 220),
        ])
        resetBtn.add([
            text(`RESTART`, { 
                font: "jerseyo",
                size: 40 
            }),
            anchor("center"),
            color(255, 255, 255),
        ])
        resetBtn.onHoverUpdate(() => {
            resetBtn.color = rgb(200, 200, 200)
            resetBtn.use(scale(1.1))
            setCursor("pointer")
        })
        resetBtn.onHoverEnd(() => {
            resetBtn.use(scale(1))
            resetBtn.color = rgb(220, 220, 220)
            setCursor("default")
        })
        resetBtn.onClick(() => {
            resetInputs()
            if(levelGlobal == 1){
                websiteGoTo('weaponSelect')
            }
            else{
                go(levelGlobal)
            }
        })

        add([
            text("You died...", {
                font: "jersey",
                size: 50,
            }),
            pos(camPos().x, camPos().y - 100),
            anchor("center"),
            color(255, 0, 0),
        ])
    }

    player.on("death", () => {
        destroy(player)
        roundComplete = true
        isPaused = true
        showDeathScreen({ score: enemiesDied*coins*diffLevel*round, round: Math.max(1, round - 1) })
        revealLore("playerLore")
    })
})

scene("deathScreen", (result) => {
    gameQuestions = false
    let red = 255
    let green = 255
    let blue = 255
    //Match website theme
    if(darkMode){red = 0; green = 0; blue = 0}
    else{red = 255; green = 255; blue = 255}
    setBackground(rgb(red, green, blue))
    add([
        text("Press M to return to menu", { 
            font: "jersey",
            size: 32 
        }),
        pos(center()),
        anchor("center"),
        color(255, 0, 0),
    ])
    add([
        text("You died...", { 
            font: "jersey",
            size: 50 
        }),
        pos(center().x, center().y-100),
        anchor("center"),
        color(255, 0, 0),
    ])
    const scoreLabel = add([
        text(`Score: ${result?.score || 0}`, { 
            font: "jersey",
            size: 32 
        }),
        pos(24, 24),
        color(0, 0, 0),
    ])
})

scene("winScreen", () => {
    let red = 255
    let green = 255
    let blue = 255
    if(darkMode){red = 0; green = 0; blue = 0}
    else{red = 255; green = 255; blue = 255}
    setBackground(rgb(red, green, blue))
    add([
        text("Press M to return to menu"),
        pos(center()),
        anchor("center"),
        color(0, 0, 255),
    ])
    add([
        text("You won!"),
        pos(center().x, center().y-100),
        anchor("center"),
        color(0, 0, 255),
    ])
})

scene(2, () => {
    let red = 255
    let green = 255
    let blue = 255
    let textColor = rgb(0, 0, 0)
    //Match theme
    if(darkMode){red = 0; green = 0; blue = 0; textColor = rgb(255, 255, 255)}
    else{red = 255; green = 255; blue = 255; textColor = rgb(0, 0, 0)}
    setBackground(rgb(red, green, blue))
    setGravity(1600)
    setCursor("default")
    addLevel([
        "                                                      ",
        "                                                      ",
        "                                                      ",
        "                                                      ",
        "                                                      ",
        "    ========                           =====          ",
        "               ============                           ",
        "                                    ======            ",
        "                                                      ",
        "       ======                                 ====    ",
        "                    =======      =======              ",
        "                                                      ",
        "           =======         =                          ",
        "                                    ===========       ",
        "                         =======                      ",
        "       ======                                         ",
        "                =                                     ",
        "                    =========           ===           ",
        "   =======                                            ",
    ],
    {
        //Define the size of tile block
        tileWidth: 32,
        tileHeight: 32,
        //Define what each symbol means, by a function returning a component list (what will be passed to add())
        tiles: {
            "=": () => [
                rect(32, 32),
                area(),
                body({ isStatic: true }),
                color(130, 180, 180),
                "tile",
            ]
        }
    })
    let score = 0
    const scoreLabel = add([
        text(score),
        pos(24, 24),
        color(textColor),
    ])
    const obj = add([
        text("Survive!"),
        pos(center().x-80, 24),
        color(textColor),
    ])
    onUpdate(() => {
        score++
        scoreLabel.text = score
    })
    //Death condition
    add([
        pos(-600, 850),
        rect(4000, 40),
        area(),
        body({ isStatic: true }),
        color(0, 0, 0),
        "death"
    ])
    loadBean()
    const player = add([
        sprite("bean"),  //Renders as a sprite
        pos(200, 80),    //Position in world
        area(),          //Has a collider
        body(),          //Responds to physics and gravity
        "player",
        "friendly",
        {
            speed: 300,
        },
    ])
    //Controls
    onKeyPress("space", () => {if(player.isGrounded()){player.jump()}})
    onKeyDown("a", () => {player.move(-player.speed, 0)})
    onKeyDown("d",() => {player.move(+player.speed, 0)})

    player.onCollide("tile", (tile) => {
        tile.untag("tile")  //VERY IMPORTANT!!! All tiles with "tile" tag are checked for collision, so now cracked tiles are no longer checked for collision
        tile.use(color(255, 0, 0))
        wait(0.7, () => {
            shake()
            tile.use(body({ isStatic: false }))
            tile.untag("area")
        })
        wait(1.3, () => {
            tile.destroy()
        })
    })

    player.onCollide("death", () => {
        go("deathScreen", score)
    })
})

scene(3, () => {
    let red = 255
    let green = 255
    let blue = 255
    let textColor = rgb(0, 0, 0)
    if(darkMode){red = 0; green = 0; blue = 0; textColor = rgb(255, 255, 255)}
    else{red = 255; green = 255; blue = 255; textColor = rgb(0, 0, 0)}
    setBackground(rgb(red, green, blue))
    setGravity(1600)
    setCursor("default")
    addLevel([
        "=                                                    =",
        "=                                                    =",
        "=                                                    =",
        "=                                                    =",
        "=                                                    =",
        "=                                                    =",
        "=                                                    =",
        "=                                                    =",
        "=                      =                             =",
        "=                      =                             =",
        "=                      =            =       =        =",
        "=                      =                             =",
        "=                      =                             =",
        "=               ==     =          ==   eee   ==      =",
        "=                      =            =========        =",
        "=                      =                             =",
        "=                                                    =",
        "======================================================",
    ],
    {
        //Define the size of tile block
        tileWidth: 32,
        tileHeight: 32,
        //Define what each symbol means, by a function returning a component list (what will be passed to add())
        tiles: {
            "=": () => [
                rect(32, 32),
                area(),
                body({ isStatic: true }),
                color(127, 200, 200),
                "tile",
            ],
            "e": () => [
                rect(32, 32),
                area(),
                body({ isStatic: true }),
                color(10, 200, 10),
                "goal",
            ]
        }
    })
    loadBean()
    const player = add([
        sprite("bean"),  //Renders as a sprite
        pos(200, 80),    //Position in world
        area(),          //Has a collider
        body(),          //Responds to physics and gravity
        "player",
        "friendly",
        {
            dir: RIGHT,
            dead: false,
            speed: 300,
        },
    ])
    const controlsLabel = add([
        text("Press e to place blocks"),
        pos(center().x-250, 24),
        color(textColor),
    ])
    const hintLabel = add([
        text("Press k to restart"),
        pos(width()-450, height()-100),
        color(textColor),
    ])

    //Controls
    onKeyPress("space", () => {
        if(player.isGrounded()){
            player.jump()
        }
        if(rand() < 0.05){
            addKaboom(player.pos)
            if(blocks > 0){
                for (let i=0; i<10; i++){
                    add([
                        pos(player.pos.x+50, player.pos.y),
                        rect(32, 32),
                        area(),
                        body({ isStatic: false }),
                        color(255, 100, 0),
                        outline(4),
                    ])
                }
            }
            blocks = 0
            blockLabel.text = `you tripped`
        }
    })
    onKeyDown("a", () => {player.move(-player.speed, 0)})
    onKeyDown("d", () => {player.move(+player.speed, 0)})
    onKeyDown("s", () => {shake()})
    onKeyPress("k", () => go(levelGlobal))    //Overide playLevel() so button level is not started
    let blocks = 5
    const blockLabel = add([
        text(`Blocks: ${blocks}`),
        pos(24, 24),
        color(textColor),
    ])
    onKeyPress("e", () => {
        if(blocks >0){
            add([
                pos(player.pos.x+50, player.pos.y),
                rect(32, 32),
                area(),
                body({ isStatic: false }),
                color(255, 100, 0),
                outline(4),
            ])
            blocks -= 1
            blockLabel.text = `Blocks: ${blocks}`   //Update label
        }
    })
    onCollide("player", "goal", () => {
        go("winScreen")
    })
})

scene(4, () => {
    let red = 255
    let green = 255
    let blue = 255
    let textColor = rgb(0, 0, 0)
    if(darkMode){red = 0; green = 0; blue = 0; textColor = rgb(255, 255, 255)}
    else{red = 255; green = 255; blue = 255; textColor = rgb(0, 0, 0)}
    setBackground(rgb(red, green, blue))
    setGravity(0)
    let score = 0

    //Original function for firing bullets
    function bullet(){
        let direction = toWorld(mousePos()).sub(player.pos).unit()  //From player
        const bullet = add([
            pos(player.pos),
            rect(8, 8),
            area(),
            color(0, 0, 0),
            "bullet",
            { speed: 500, dir: direction },
            offscreen({ destroy: true }),
        ])
        bullet.onUpdate(() => {
            bullet.move(bullet.dir.scale(bullet.speed))
        })
        bullet.onCollide("enemy", (enemy) => {
            enemy.hp -= (20)
            bullet.destroy()
        })
    }
    
    //Experimental code for weapon class
    class gun{
        constructor(fireRate, bulletSpeed, bulletColor, bulletDamage, magSize, bulletsFired, spread){
            this.fireRate = fireRate
            this.bulletSpeed = bulletSpeed
            this.bulletColor = bulletColor
            this.bulletDamage = bulletDamage
            this.magSize = magSize
            this.bulletsFired = bulletsFired
            this.spread = spread
        }
        fireWeapon(){
            const baseDir = toWorld(mousePos()).sub(player.pos).unit()  //toWorld() lets func work outside initial map boundaries
            for (let i = 0; i < this.bulletsFired; i++){
                //Find angle and add random spread
                const angle = baseDir.angle() + rand(-this.spread, this.spread)
                const direction = Vec2.fromAngle(angle)
                const bullet = add([
                    pos(player.pos),
                    rect(8, 8),
                    area(),
                    color(this.bulletColor),
                    "bullet",   //Collision tag
                    { speed: this.bulletSpeed, dir: direction },
                    offscreen({ destroy: true }),
                ])
                //Move by speed attribute every frame
                bullet.onUpdate(() => {bullet.move(bullet.dir.scale(this.bulletSpeed))})
                bullet.onCollide("enemy", (enemy) => {enemy.hp -= (this.bulletDamage), bullet.destroy()})
            }
        }
    }

    //Player code
    loadBean()
    const player = add([
        sprite("bean"),
        pos(center()),
        area(),
        anchor("center"),   //So bullets spawn at center
        body(),
        health(100),
        "player",
        { speed: 400 },
        offscreen({ destroy: true }),   //Keep player in bounds
    ])
    //fireRate, bulletSpeed, bulletColor, bulletDamage, magSize, bulletsFired, spread
    let gunTest = new gun(10, 700, rgb(41, 41, 41), 20, 5, 7, 10)

    const scoreLabel = add([
        text(`Score: ${score}`),
        pos(width()-240, height()-100),
        color(textColor),
    ])
    const healthLabel = add([
        text(`Health: ${player.hp}`),
        pos(24, height()-100),
        color(textColor),
    ])
    const obj = add([
        text("Survive!"),
        pos(center().x-80, 24),
        color(textColor),
    ])
    
    //Make enemies
    const enemyNum = 7
    const enemies = []
    const minSpawnDist = 300

    function spawnEnemy(){
        let x, y
        let tries = 0

        //Brute force spawn until not close to player
        do{
            //Within map
            x = Math.random() * width()
            y = Math.random() * height()
            tries++
        }while(player && player.exists() && player.pos.dist(vec2(x, y)) < minSpawnDist && tries < 50)

        const enemy = add([
            sprite("bean"),
            pos(x, y),
            area(),
            body(),
            health(Math.random() * 50 + 20),
            color(Math.random() * 255, Math.random() * 255, Math.random() * 255),
            "enemy",
            { speed: Math.random() * 200 + 50 },
        ])

        enemy.on("death", () => {
            destroy(enemy)
        })

        return enemy
    }

    for (let i = 0; i < enemyNum; i++){
        enemies.push(spawnEnemy())
    }

    onUpdate(() => {
        score++
        //Update labels
        scoreLabel.text = `Score: ${score}`
        healthLabel.text = `Health: ${player.hp}`

        for (const enemy of enemies){
            if(!enemy.exists()){
                continue
            }
            //Enemy movement
            const direction = player.pos.sub(enemy.pos).unit()
            enemy.move(direction.scale(enemy.speed))
        }
    })

    //Player controls
    onKeyDown("w", () => player.move(0, -player.speed))
    onKeyDown("a", () => player.move(-player.speed, 0))
    onKeyDown("s", () => player.move(0, player.speed))
    onKeyDown("d", () => player.move(player.speed, 0))
    onKeyDown("e", () => bullet())
    onKeyPress("k", () => addKaboom(player.pos))
    onClick(() => gunTest.fireWeapon())

    //Collision with enemy
    onCollideUpdate("player", "enemy", () => {
        player.hp -= (1)
        shake(8)
    })
    onDestroy("enemy", () => {
        //Always 7 enemies on screen
        enemies.push(spawnEnemy())
    })

    //Player death code
    onDestroy("player", () => go("deathScreen", score))
    player.on("death", () => {
        destroy(player)
        go("deathScreen", score)
    })
})
