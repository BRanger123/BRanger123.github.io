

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
