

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