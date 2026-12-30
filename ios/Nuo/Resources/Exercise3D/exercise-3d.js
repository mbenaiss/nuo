(()=>{function _n(e,t,n,i){return Array.from({length:e},(s,r)=>({value:r+1,label:String(r+1),good:i.includes(r+1),at:t+(n-t)*r/(e-1)}))}var Jn=[{draw:"line",from:"handL",to:"-handL"},{draw:"dot",at:"handL"}],Ge=(e,t,n,i)=>({draw:"pointer",at:e,text:t,dx:n,dy:i});function Jt(e,t="pin"){return{kind:"load",name:e("Load","Charge"),title:e("The orange pin","La goupille orange"),text:e("Push it all the way in under the plate you want. Turn it a little to check that it holds.","Enfonce-la à fond sous la plaque voulue. Tourne-la un peu pour vérifier qu'elle est bien prise."),marks:[Ge(t,e("Pin","Goupille"),0,-58)]}}var Kn={target:[-0.78,0.55,0.1],around:24,above:10,width:1.15,height:1.2},Ve=(e)=>()=>e;var Nu=[1.35,1.65,1.95],Uu=[0.16,0.44,0.72];function gl(e,t,n,i){return{options:t.map((s,r)=>({value:r+1,label:n[r],good:r+1===i,at:s})),optionsLabel:e("Pulley height","Hauteur de la poulie"),initial:i}}var _l=(e,t)=>({kind:"pulley",name:e("Pulley","Poulie"),marks:[{draw:"line",from:"pulley",to:"ring"},Ge("pin",e("Pulley pin","Goupille de la poulie"),0,t)]}),xl=(e,t)=>({kind:"load",name:e("Load","Charge"),title:e("The orange pin","La goupille orange"),text:e("Push it all the way in under the plate you want. Start light: the elbows must not move.","Enfonce-la à fond sous la plaque voulue. Commence léger : les coudes ne doivent pas bouger."),marks:[Ge([-0.25,0.407,t+0.26],e("Pin","Goupille"),0,-58)]}),vl=(e)=>[Ge("elL",e("Elbow fixed","Coude fixe"),62,30)];function yl(e,t){return{move:{target:[0,0.98,0.2],around:68,above:8,width:1.6,height:2.05},side:{target:[0,0.98,0.28],around:90,above:4,width:1.75,height:2.05},other:{target:[0,1.02,0.1],around:128,above:12,width:1.45,height:2},pulley:t?{target:[0,1.4,0.28],around:74,above:6,width:1.3,height:1.25}:{target:[0,0.62,0.32],around:72,above:10,width:1.4,height:1.35},grip:t?{target:[0,1.3,0.22],around:60,above:12,width:1,height:0.9}:{target:[0,0.98,0.15],around:58,above:12,width:1,height:0.9},feet:{target:[0,0.45,0.1],around:60,above:14,width:1.3,height:1.1},load:{target:[-0.05,0.6,e+0.2],around:-58,above:10,width:1.15,height:1.2},muscles:t?{target:[0,1.2,0.08],around:104,above:8,width:1.15,height:1.15}:{target:[0,1.2,0.1],around:60,above:8,width:1.15,height:1.15}}}function bl(e,t,n){return{id:t,path:"handL",cues:vl(e),steps:n.steps,avoid:n.avoid,muscles:[{name:e("Triceps","Triceps"),level:Ve(3)},{name:e("Forearms","Avant-bras"),level:Ve(1)}],muscleNote:n.muscleNote,settings:[_l(e,66),n.grip,xl(e,0.62)],...gl(e,Nu,[e("Chest","Poitrine"),e("Chin","Menton"),e("Above head","Au-dessus")],3),verdict:(i)=>i===3?{tone:"good",title:e("Good setting","Bon réglage"),text:e("Pulley above your head: the cable pulls upwards and the triceps push all the way down.","Poulie au-dessus de la tête : le câble tire vers le haut et les triceps poussent jusqu'en bas.")}:{tone:"bad",title:e("Pulley too low","Poulie trop basse"),text:e("The cable pulls forward, not up: the start of the movement weighs almost nothing. Raise it.","Le câble tire vers l'avant, pas vers le haut : le début du geste ne pèse presque rien. Monte la poulie.")},otherView:e("Behind","Derrière"),views:yl(0.62,!0)}}function Sl(e){return bl(e,"triceps-rope",{steps:[[e("Start","Départ"),e("Elbows close to your ribs, forearms up, body leaning slightly. The elbows will not move.","Coudes près des côtes, avant-bras relevés, buste à peine penché. Les coudes ne bougeront plus.")],[e("Push","Pousse"),e("Straighten your arms downwards. Breathe out, over 1 to 2 seconds.","Tends les bras vers le bas. Souffle, en 1 à 2 secondes.")],[e("Bottom","En bas"),e("Spread the ends of the rope past your thighs and squeeze for half a second.","Écarte les bouts de la corde de chaque côté des cuisses et contracte une demi-seconde.")],[e("Return","Retour"),e("Let the rope rise over 3 seconds, breathing in, without lifting your elbows.","Laisse remonter la corde en 3 secondes en inspirant, sans lever les coudes.")]],avoid:[e("Elbows moving forward and back","Les coudes qui avancent et reculent"),e("Leaning on the rope with the whole body","S'appuyer sur la corde avec tout le corps"),e("Stopping before the arms are straight","S'arrêter avant d'avoir les bras tendus")],muscleNote:()=>e("The three heads of the triceps straighten the elbow. The body only holds still.","Les trois faisceaux du triceps tendent le coude. Le reste du corps ne fait que tenir."),grip:{kind:"grip",name:e("Hands","Mains"),title:e("Palms facing each other","Paumes face à face"),text:e("Hold the rope just above the ends, thumbs up. The ends stop your hands from sliding.","Tiens la corde juste au-dessus des embouts, pouces vers le haut. Les embouts empêchent les mains de glisser."),marks:[Ge("handL",e("Above the end","Au-dessus de l'embout"),40,56)]}})}function Ml(e){return bl(e,"triceps-bar",{steps:[[e("Start","Départ"),e("Hands shoulder-width on the bar, elbows close to your ribs, forearms up.","Mains à la largeur des épaules sur la barre, coudes près des côtes, avant-bras relevés.")],[e("Push","Pousse"),e("Bring the bar down to your thighs. Breathe out, over 1 to 2 seconds.","Descends la barre jusqu'aux cuisses. Souffle, en 1 à 2 secondes.")],[e("Bottom","En bas"),e("Arms straight, wrists straight, triceps squeezed for half a second.","Bras tendus, poignets droits, triceps contractés une demi-seconde.")],[e("Return","Retour"),e("Let the bar rise over 3 seconds, breathing in, until your forearms point up again.","Laisse remonter la barre en 3 secondes en inspirant, jusqu'à ce que les avant-bras se relèvent.")]],avoid:[e("Elbows moving away from the body","Les coudes qui s'écartent du corps"),e("Wrists breaking under the load","Les poignets qui cassent sous la charge"),e("Pushing with the shoulders","Pousser avec les épaules")],muscleNote:()=>e("With a bar, you can usually push a little heavier than with the rope.","À la barre, on pousse en général un peu plus lourd qu'à la corde."),grip:{kind:"grip",name:e("Hands","Mains"),title:e("Palms down, wrists straight","Paumes vers le bas, poignets droits"),text:e("Both hands at the same distance from the middle. The wrist stays in line with the forearm all along.","Les deux mains à la même distance du milieu. Le poignet reste dans l'axe de l'avant-bras tout du long."),marks:[Ge("wrL",e("Wrist straight","Poignet droit"),40,56)]}})}function wl(e,t,n){return{id:t,path:"handL",cues:vl(e),steps:n.steps,avoid:n.avoid,muscles:n.muscles,muscleNote:n.muscleNote,settings:[_l(e,-66),n.grip,xl(e,0.74)],...gl(e,Uu,[e("Floor","Au sol"),e("Knees","Genoux"),e("Thighs","Cuisses")],1),verdict:(i)=>i===1?{tone:"good",title:e("Good setting","Bon réglage"),text:e("Pulley at the bottom: the cable pulls down and the arms work from start to finish.","Poulie tout en bas : le câble tire vers le bas et les bras travaillent du début à la fin.")}:{tone:"bad",title:e("Pulley too high","Poulie trop haute"),text:e("The cable pulls you forward and the load drops at the top. Lower the pulley.","Le câble te tire vers l'avant et la charge s'allège en haut. Descends la poulie.")},otherView:e("Behind","Derrière"),views:yl(0.74,!1)}}function El(e){return wl(e,"hammer-curl",{steps:[[e("Start","Départ"),e("One step from the pulley, arms almost straight, palms facing each other.","À un pas de la poulie, bras presque tendus, paumes face à face.")],[e("Curl","Plie"),e("Raise your hands towards your shoulders, elbows fixed. Breathe out, 1 to 2 seconds.","Monte les mains vers les épaules, coudes fixes. Souffle, en 1 à 2 secondes.")],[e("Top","En haut"),e("Hands in front of your shoulders, thumbs up. Squeeze for half a second.","Mains devant les épaules, pouces vers le haut. Contracte une demi-seconde.")],[e("Return","Retour"),e("Lower over 3 seconds, breathing in, until your arms are almost straight.","Descends en 3 secondes en inspirant, jusqu'à avoir les bras presque tendus.")]],avoid:[e("Swinging the body to lift","Se balancer pour monter la charge"),e("Elbows moving forward","Les coudes qui partent vers l'avant"),e("Turning the palms up","Tourner les paumes vers le haut")],muscles:[{name:e("Biceps and brachialis","Biceps et brachial"),level:Ve(3)},{name:e("Forearms","Avant-bras"),level:Ve(3)}],muscleNote:()=>e("With thumbs up, the brachialis and the top of the forearm work more than in a palms-up curl.","Pouces vers le haut, le brachial et le dessus de l'avant-bras travaillent plus que paumes vers le haut."),grip:{kind:"grip",name:e("Hands","Mains"),title:e("Like holding a hammer","Comme pour tenir un marteau"),text:e("Hold the rope against the ends, thumbs towards them. Palms face each other from start to finish.","Tiens la corde contre les embouts, pouces de leur côté. Les paumes se font face du début à la fin."),marks:[Ge("handL",e("Thumb up","Pouce vers le haut"),30,-60)]}})}function Tl(e){return wl(e,"curl-bar",{steps:[[e("Start","Départ"),e("One step from the pulley, hands on the slanted parts of the bar, arms almost straight.","À un pas de la poulie, mains sur les parties inclinées de la barre, bras presque tendus.")],[e("Curl","Plie"),e("Raise the bar towards your shoulders, elbows fixed. Breathe out, 1 to 2 seconds.","Monte la barre vers les épaules, coudes fixes. Souffle, en 1 à 2 secondes.")],[e("Top","En haut"),e("Forearms up, elbows still by your ribs. Squeeze for half a second.","Avant-bras relevés, coudes toujours près des côtes. Contracte une demi-seconde.")],[e("Return","Retour"),e("Lower over 3 seconds, breathing in. Do not let the cable pull you.","Descends en 3 secondes en inspirant. Ne te laisse pas tirer par le câble.")]],avoid:[e("Leaning back to finish the rep","Se pencher en arrière pour finir"),e("Elbows moving forward","Les coudes qui partent vers l'avant"),e("Bending the wrists towards you","Casser les poignets vers toi")],muscles:[{name:e("Biceps","Biceps"),level:Ve(3)},{name:e("Forearms","Avant-bras"),level:Ve(1)}],muscleNote:()=>e("The bent bar turns the palms slightly inwards: gentler on the wrists than a straight bar.","La barre coudée tourne un peu les paumes vers l'intérieur : plus doux pour les poignets qu'une barre droite."),grip:{kind:"grip",name:e("Hands","Mains"),title:e("On the slanted parts","Sur les parties inclinées"),text:e("Palms up, thumbs slightly higher than the little fingers. Both hands at the same distance from the middle.","Paumes vers le haut, pouces un peu plus hauts que les petits doigts. Les deux mains à la même distance du milieu."),marks:[Ge("handL",e("Slanted part","Partie inclinée"),40,56)]}})}var Al=(e)=>[{name:e("Lats","Grand dorsal"),level:Ve(3)},{name:e("Middle of the back","Milieu du dos"),level:Ve(2)},{name:e("Biceps","Biceps"),level:Ve(2)},{name:e("Back of the shoulders","Arrière des épaules"),level:Ve(1)}];function Rl(e){return{options:_n(4,0,0.14,[1]),optionsLabel:e("Notches above the thighs","Crans au-dessus des cuisses"),initial:1,verdict:(t)=>t===1?{tone:"good",title:e("Good setting","Bon réglage"),text:e("The rollers touch your thighs without crushing them: you stay seated on the last reps.","Les boudins touchent les cuisses sans les écraser : tu restes assis sur les dernières répétitions.")}:{tone:"bad",title:e("Rollers too high","Boudins trop hauts"),text:e("Your hips will lift off the seat as soon as the weight gets heavy. Bring the rollers down.","Tes fesses vont décoller dès que la charge monte. Descends les boudins jusqu'aux cuisses.")}}}var Cl=(e)=>[{draw:"line",from:"roller",to:[0.18,0.655,0.3]},{draw:"dot",at:"roller"},Ge("roller pin",e("Roller pin","Goupille des boudins"),20,62)];function Pl(e){return{id:"lat-pulldown",path:"handL",steps:[[e("Start","Départ"),e("Arms almost straight overhead, thighs held by the rollers, chest up.","Bras presque tendus au-dessus de la tête, cuisses calées sous les boudins, poitrine sortie.")],[e("Pull","Tire"),e("Lower your shoulders, then bring your elbows down to your ribs. Breathe out, 1 to 2 seconds.","Baisse les épaules, puis descends les coudes vers les côtes. Souffle, en 1 à 2 secondes.")],[e("Bottom","En bas"),e("Handles at shoulder height, shoulder blades squeezed. Hold for half a second.","Poignées à hauteur des épaules, omoplates serrées. Tiens une demi-seconde.")],[e("Return","Retour"),e("Go back up over 3 seconds, breathing in, until you feel your back stretch.","Remonte en 3 secondes en inspirant, jusqu'à sentir le dos s'étirer.")]],avoid:[e("Swinging backward to pull","Se balancer en arrière pour tirer"),e("Pulling with the arms before the shoulders","Tirer avec les bras avant de baisser les épaules"),e("Letting the weights slam at the top","Laisser claquer les poids en haut")],muscles:Al(e),muscleNote:()=>e("The handles spread apart as they come down: the lats work over a longer path.","Les poignées s'écartent en descendant : le grand dorsal travaille sur un trajet plus long."),settings:[{kind:"roller",name:e("Rollers","Boudins"),marks:Cl(e)},{kind:"grip",name:e("Hands","Mains"),title:e("Hook, do not crush","Accroche, n'écrase pas"),text:e("Hold the handle like a hook and think of pulling with your elbow. Your forearms will tire later.","Tiens la poignée comme un crochet et pense à tirer avec le coude. Tes avant-bras fatigueront moins vite."),marks:[Ge("elL",e("The elbow pulls","Le coude tire"),40,40)]},Jt(e)],...Rl(e),otherView:e("Behind","Derrière"),views:{move:{target:[0,0.98,0.15],around:58,above:10,width:1.8,height:2},side:{target:[0,0.95,0.25],around:90,above:5,width:1.95,height:1.95},other:{target:[0,1,0.1],around:152,above:12,width:1.6,height:1.95},roller:{target:[0.05,0.68,0.25],around:60,above:12,width:1.15,height:1},grip:{target:[0.15,1.45,0.15],around:48,above:6,width:1.2,height:1.05},load:{target:[-0.78,0.55,0.42],around:24,above:10,width:1.15,height:1.2},muscles:{target:[0,1,0.05],around:150,above:14,width:1.4,height:1.45}}}}function Ll(e){return{id:"cable-pulldown",path:"handL",steps:[[e("Start","Départ"),e("Hands a little wider than your shoulders, arms almost straight, thighs held.","Mains un peu plus larges que les épaules, bras presque tendus, cuisses calées.")],[e("Pull","Tire"),e("Lower your shoulders, then bring the bar to your upper chest. Breathe out, 1 to 2 seconds.","Baisse les épaules, puis amène la barre au haut de la poitrine. Souffle, en 1 à 2 secondes.")],[e("Bottom","En bas"),e("Bar under your chin, elbows close to your ribs, body barely leaning back.","Barre sous le menton, coudes près des côtes, buste à peine incliné vers l'arrière.")],[e("Return","Retour"),e("Let the bar go up over 3 seconds, breathing in, without letting your shoulders jump.","Laisse remonter la barre en 3 secondes en inspirant, sans relâcher les épaules d'un coup.")]],avoid:[e("Pulling the bar behind the neck","Tirer la barre derrière la nuque"),e("Swinging backward to pull","Se balancer en arrière pour tirer"),e("A grip so wide that the movement gets short","Une prise si large que le geste devient court")],muscles:Al(e),muscleNote:()=>e("The lats bring the arms down, the biceps help bend the elbows.","Le grand dorsal descend les bras, les biceps aident à plier les coudes."),settings:[{kind:"roller",name:e("Rollers","Boudins"),marks:Cl(e)},{kind:"grip",name:e("Hands","Mains"),title:e("A hand's width past the shoulders","Une main de plus que les épaules"),text:e("Palms forward, both hands at the same distance from the middle. At the bottom, the forearms are nearly vertical.","Paumes vers l'avant, les deux mains à la même distance du milieu. En bas, les avant-bras sont presque verticaux."),marks:[{draw:"line",from:"handL",to:"-handL",dashed:!0},{draw:"dot",at:"handL"},{draw:"dot",at:"-handL"}]},Jt(e)],...Rl(e),otherView:e("Behind","Derrière"),views:{move:{target:[0,1,0.15],around:58,above:9,width:1.75,height:2.1},side:{target:[0,1,0.25],around:90,above:5,width:1.9,height:2.1},other:{target:[0,1.05,0.1],around:152,above:11,width:1.6,height:2.05},roller:{target:[0.05,0.68,0.25],around:60,above:12,width:1.15,height:1},grip:{target:[0,1.45,0.15],around:152,above:6,width:1.35,height:1.05},load:{target:[0.1,0.55,0.85],around:62,above:10,width:1.15,height:1.2},muscles:{target:[0,1,0.05],around:150,above:14,width:1.4,height:1.45}}}}var Il=(e)=>[{name:e("Lats","Grand dorsal"),level:Ve(3)},{name:e("Middle of the back","Milieu du dos"),level:Ve(3)},{name:e("Back of the shoulders","Arrière des épaules"),level:Ve(2)},{name:e("Biceps","Biceps"),level:Ve(2)}];function Dl(e){return{id:"seated-row",path:"handL",steps:[[e("Start","Départ"),e("Chest against the pad, arms stretched, shoulders let forward without rounding your back.","Poitrine contre l'appui, bras tendus, épaules vers l'avant sans arrondir le dos.")],[e("Pull","Tire"),e("Bring your elbows behind you, close to the body. Breathe out, over 1 to 2 seconds.","Amène les coudes derrière toi, près du corps. Souffle, en 1 à 2 secondes.")],[e("Back","Arrière"),e("Shoulder blades squeezed, chest still on the pad. Hold for half a second.","Omoplates serrées, poitrine toujours sur l'appui. Tiens une demi-seconde.")],[e("Return","Retour"),e("Let your arms go forward over 3 seconds, breathing in, and your shoulder blades open.","Laisse repartir les bras en 3 secondes en inspirant, et les omoplates s'écarter.")]],avoid:[e("The chest leaving the pad to pull","La poitrine qui décolle de l'appui pour tirer"),e("Shoulders rising towards the ears","Les épaules qui montent vers les oreilles"),e("Pulling with the wrists bent","Tirer avec les poignets cassés")],muscles:Il(e),muscleNote:()=>e("The pad holds your chest: your lower back rests while the middle of the back works.","L'appui tient la poitrine : le bas du dos se repose pendant que le milieu du dos travaille."),settings:[{kind:"seat",name:e("Seat","Siège"),marks:[...Jn,Ge("seat lever",e("Seat lever","Levier du siège"),40,56)]},{kind:"chest",name:e("Pad","Appui"),title:e("Arms straight, weights lifted","Bras tendus, poids décollés"),text:e("Set the chest pad so you can just reach the handles. With arms stretched, the weights must already hang.","Règle l'appui pour atteindre tout juste les poignées. Bras tendus, les poids doivent déjà être décollés."),marks:[Ge("chest pin",e("Pad knob","Bouton de l'appui"),10,-72)]},Jt(e)],options:_n(5,-0.07,0.07,[3]),optionsLabel:e("Seat height","Hauteur du siège"),initial:3,verdict:(t)=>{if(t<3)return{tone:"bad",title:e("Seat too low","Siège trop bas"),text:e("The handles come to your chest: the shoulders rise and the lats let go. Raise the seat.","Les poignées arrivent à la poitrine : les épaules montent et le dos lâche. Monte le siège.")};if(t>3)return{tone:"bad",title:e("Seat too high","Siège trop haut"),text:e("You pull towards your hips and the pad presses on your belly. Lower the seat.","Tu tires vers les hanches et l'appui pousse sur le ventre. Baisse le siège.")};return{tone:"good",title:e("Good setting","Bon réglage"),text:e("Handles at the bottom of the ribs, forearms level. The notch number may differ on your machine.","Poignées au bas des côtes, avant-bras à l'horizontale. Le numéro du cran peut changer sur ta machine.")}},otherView:e("Behind","Derrière"),views:{move:{target:[0,0.92,0.2],around:66,above:11,width:1.7,height:1.9},side:{target:[0,0.92,0.25],around:90,above:5,width:1.75,height:1.9},other:{target:[0,0.92,0.1],around:148,above:15,width:1.5,height:1.8},seat:{target:[0.05,0.78,0.18],around:64,above:9,width:1.35,height:1.2},chest:{target:[0.05,0.95,0.35],around:78,above:12,width:1.1,height:0.95},load:{target:[-0.78,0.55,0.67],around:24,above:10,width:1.15,height:1.2},muscles:{target:[0,0.95,0.05],around:146,above:16,width:1.3,height:1.3}}}}function Nl(e){let t={1:{tone:"plain",title:e("Low pulley","Poulie basse"),text:e("The cable rises towards you: it works, but it pulls your back forward more. Keep your chest up.","Le câble monte vers toi : ça marche, mais il tire plus le dos vers l'avant. Garde la poitrine sortie.")},2:{tone:"good",title:e("Good setting","Bon réglage"),text:e("Pulley level with your navel: the cable stays level when the handle touches your belly.","Poulie à hauteur du nombril : le câble est horizontal quand la poignée touche le ventre.")},3:{tone:"bad",title:e("Too high","Trop haut"),text:e("The cable comes down on you: the elbows rise and the lats work less. Lower the pulley.","Le câble descend vers toi : les coudes montent et le grand dorsal travaille moins. Baisse la poulie.")}};return{id:"cable-row",path:"handL",steps:[[e("Start","Départ"),e("Knees slightly bent, back flat, arms stretched. Lean forward a little, no more.","Genoux un peu fléchis, dos plat, bras tendus. Penche-toi un peu vers l'avant, pas plus.")],[e("Pull","Tire"),e("Sit up straight, then bring the handle to your navel. Breathe out, over 1 to 2 seconds.","Redresse-toi, puis amène la poignée au nombril. Souffle, en 1 à 2 secondes.")],[e("Back","Arrière"),e("Elbows behind the body, shoulder blades squeezed, chest up. Half a second.","Coudes derrière le corps, omoplates serrées, poitrine sortie. Une demi-seconde.")],[e("Return","Retour"),e("Let the handle go over 3 seconds, breathing in. The back stays flat.","Laisse repartir la poignée en 3 secondes en inspirant. Le dos reste plat.")]],avoid:[e("Rounding the lower back at the front","Arrondir le bas du dos à l'avant"),e("Rocking the body to pull heavier","Balancer le buste pour tirer plus lourd"),e("Locking the knees","Verrouiller les genoux")],muscles:Il(e),muscleNote:()=>e("Without a chest pad, your lower back also works, to hold you upright.","Sans appui pour la poitrine, le bas du dos travaille aussi, pour te tenir droit."),settings:[{kind:"pulley",name:e("Pulley","Poulie"),marks:[{draw:"line",from:"pulley",to:"ring"},Ge("pin",e("Pulley pin","Goupille de la poulie"),40,-66)]},{kind:"feet",name:e("Feet","Pieds"),title:e("Knees slightly bent","Genoux un peu fléchis"),text:e("Set your feet flat on the plates, then slide back until your arms are stretched and the weights hang.","Pose les pieds à plat sur les plateaux, puis recule jusqu'à avoir les bras tendus et les poids décollés."),marks:[Ge("kneeL",e("Knee bent","Genou fléchi"),0,-66)]}],options:[1,2,3].map((n)=>({value:n,label:[e("Floor","Au sol"),e("Navel","Nombril"),e("Chest","Poitrine")][n-1],good:n===2,at:[0.3,0.72,1.14][n-1]})),optionsLabel:e("Pulley height","Hauteur de la poulie"),initial:2,verdict:(n)=>t[n],otherView:e("Behind","Derrière"),views:{move:{target:[0,0.72,0.42],around:58,above:11,width:1.75,height:1.6},side:{target:[0,0.72,0.5],around:90,above:5,width:1.95,height:1.55},other:{target:[0,0.8,0.2],around:146,above:15,width:1.5,height:1.55},pulley:{target:[0,0.86,0.72],around:74,above:8,width:1.85,height:1.45},feet:{target:[0,0.6,0.55],around:62,above:16,width:1.4,height:1.05},muscles:{target:[0,0.9,0.05],around:146,above:16,width:1.3,height:1.3}}}}function Ul(e){return{id:"pec-fly",path:"handL",cues:[Ge("elL",e("Elbow soft, fixed","Coude souple, fixe"),0,66)],steps:[[e("Start","Départ"),e("Arms open in line with your chest, elbows slightly bent, back flat on the pad.","Bras ouverts dans l'alignement de la poitrine, coudes un peu fléchis, dos plaqué au dossier.")],[e("Close","Ferme"),e("Bring the handles together as if hugging a tree. Breathe out, over 1 to 2 seconds.","Rapproche les poignées comme pour enlacer un arbre. Souffle, en 1 à 2 secondes.")],[e("Closed","Fermé"),e("Hands almost touching in front of your chest. Squeeze for half a second.","Mains presque jointes devant la poitrine. Contracte une demi-seconde.")],[e("Return","Retour"),e("Open over 3 seconds, breathing in. Stop when your elbows reach your chest line.","Ouvre en 3 secondes en inspirant. Arrête-toi quand les coudes arrivent à hauteur du buste.")]],avoid:[e("Opening the arms far behind the body","Ouvrir les bras loin derrière le corps"),e("Bending and straightening the elbows","Plier et tendre les coudes pendant le geste"),e("Shoulders rising towards the ears","Les épaules qui montent vers les oreilles")],muscles:[{name:e("Chest","Pectoraux"),level:Ve(3)},{name:e("Front of the shoulders","Avant des épaules"),level:Ve(2)},{name:e("Biceps","Biceps"),level:Ve(1)}],muscleNote:()=>e("The chest closes the arms on its own: the triceps hardly help, unlike in a press.","Les pectoraux ferment les bras seuls : les triceps n'aident presque pas, contrairement à un développé."),settings:[{kind:"seat",name:e("Seat","Siège"),marks:[...Jn,Ge("seat lever",e("Seat lever","Levier du siège"),40,60)]},{kind:"grip",name:e("Hands","Mains"),title:e("Wrists straight","Poignets droits"),text:e("Hold the handles without crushing them, wrist in line with the forearm. The elbows lead, not the hands.","Tiens les poignées sans les écraser, poignet dans l'axe de l'avant-bras. Ce sont les coudes qui mènent."),marks:[Ge("wrL",e("Wrist straight","Poignet droit"),-20,-64)]},Jt(e)],options:_n(5,-0.07,0.07,[3]),optionsLabel:e("Seat height","Hauteur du siège"),initial:3,verdict:(t)=>{if(t<3)return{tone:"bad",title:e("Seat too low","Siège trop bas"),text:e("The handles come up to your shoulders, which do the work instead of the chest. Raise the seat.","Les poignées arrivent aux épaules, qui travaillent à la place des pectoraux. Monte le siège.")};if(t>3)return{tone:"bad",title:e("Seat too high","Siège trop haut"),text:e("The handles are under your chest: your arms point down. Lower the seat.","Les poignées passent sous la poitrine et tes bras descendent. Baisse le siège.")};return{tone:"good",title:e("Good setting","Bon réglage"),text:e("Handles at mid-chest, arms level. The notch number may differ on your machine.","Poignées au milieu de la poitrine, bras à l'horizontale. Le numéro du cran peut changer sur ta machine.")}},otherView:e("Front","Face"),views:{move:{target:[0,0.98,0.05],around:36,above:12,width:1.75,height:1.85},side:{target:[0,0.95,-0.05],around:90,above:5,width:1.95,height:1.85},other:{target:[0,1,0.1],around:0,above:8,width:1.75,height:1.85},seat:{target:[0.05,0.85,0.05],around:30,above:8,width:1.65,height:1.35},grip:{target:[0.45,1.02,0.05],around:28,above:14,width:1,height:0.85},load:{target:[-0.15,0.55,-0.6],around:-66,above:10,width:1.15,height:1.2},muscles:{target:[0,1,0.08],around:24,above:14,width:1.5,height:1.3}}}}function Fl(e){let t={1:{tone:"plain",title:e("Low pulleys","Poulies basses"),text:e("The hands go up as they close: more for the upper chest. A variant, not a mistake.","Les mains montent en se fermant : plus pour le haut des pectoraux. Une variante, pas une erreur.")},2:{tone:"good",title:e("Good setting","Bon réglage"),text:e("Both pulleys at chest height, at the same notch. Same movement as the machine.","Les deux poulies à hauteur de poitrine, au même cran. Le même geste qu'à la machine.")},3:{tone:"plain",title:e("High pulleys","Poulies hautes"),text:e("The hands go down as they close: more for the lower chest. A variant, not a mistake.","Les mains descendent en se fermant : plus pour le bas des pectoraux. Une variante, pas une erreur.")}};return{id:"cable-fly",path:"handL",cues:[Ge("elL",e("Elbow soft, fixed","Coude souple, fixe"),0,66)],steps:[[e("Start","Départ"),e("One foot forward, body leaning slightly, arms open with elbows a little bent.","Un pied devant, buste à peine penché, bras ouverts et coudes un peu fléchis.")],[e("Close","Ferme"),e("Bring your hands together in front of your chest. Breathe out, over 1 to 2 seconds.","Rapproche les mains devant la poitrine. Souffle, en 1 à 2 secondes.")],[e("Closed","Fermé"),e("Hands almost touching, chest squeezed for half a second. The body has not moved.","Mains presque jointes, pectoraux contractés une demi-seconde. Le buste n'a pas bougé.")],[e("Return","Retour"),e("Open over 3 seconds, breathing in. Stop when your hands are level with your chest.","Ouvre en 3 secondes en inspirant. Arrête-toi quand les mains arrivent au niveau du buste.")]],avoid:[e("Pushing with the body to finish","Pousser avec le buste pour finir"),e("Letting the cables pull the arms back","Laisser les câbles tirer les bras en arrière"),e("Straightening the arms like a press","Tendre les bras comme dans un développé")],muscles:[{name:e("Chest","Pectoraux"),level:Ve(3)},{name:e("Front of the shoulders","Avant des épaules"),level:Ve(2)},{name:e("Biceps","Biceps"),level:Ve(1)}],muscleNote:()=>e("The cable pulls all the way: the chest keeps working even with the hands together.","Le câble tire jusqu'au bout : les pectoraux travaillent encore quand les mains se rejoignent."),settings:[{kind:"pulley",name:e("Pulleys","Poulies"),marks:[{draw:"line",from:"pulleyL",to:"ringL"},Ge("pin",e("Pulley pin","Goupille de la poulie"),-30,70)]},{kind:"feet",name:e("Feet","Pieds"),title:e("One foot forward","Un pied devant"),text:e("Stand one step in front of the columns, so the cables stay taut. Change the front foot at each set.","Place-toi un pas devant les colonnes pour que les câbles restent tendus. Change de pied à chaque série."),marks:[Ge({at:"ankL",by:[0,-0.05,0.1]},e("Front foot","Pied avant"),30,-70)]}],options:[1,2,3].map((n)=>({value:n,label:[e("Low","Basses"),e("Chest","Poitrine"),e("High","Hautes")][n-1],good:n===2,at:[0.86,1.32,1.78][n-1]})),optionsLabel:e("Pulley height","Hauteur des poulies"),initial:2,verdict:(n)=>t[n],otherView:e("Front","Face"),views:{move:{target:[0,0.98,0.05],around:26,above:10,width:1.95,height:2},side:{target:[0,0.95,0.15],around:62,above:8,width:1.7,height:1.95},other:{target:[0,0.98,0],around:0,above:6,width:2.35,height:2},pulley:{target:[0.72,1.15,0],around:-22,above:8,width:1.5,height:1.5},feet:{target:[0,0.45,0.05],around:38,above:16,width:1.5,height:1.2},muscles:{target:[0,1.25,0.08],around:18,above:12,width:1.45,height:1.15}}}}function Ol(e){return{id:"incline-machine-press",path:"handL",cues:[{draw:"line",from:"elL",to:"wrL"}],steps:[[e("Start","Départ"),e("Handles level with your upper chest, back and hips against the pads, elbows under your hands.","Poignées à hauteur du haut de la poitrine, dos et fesses plaqués, coudes sous les mains.")],[e("Push","Pousse"),e("Press up and forward: the arms close by themselves. Breathe out, over 1 to 2 seconds.","Pousse vers le haut et l'avant : les bras se referment seuls. Souffle, en 1 à 2 secondes.")],[e("Top","En haut"),e("Arms almost straight, shoulders still against the pad. Do not lock your elbows.","Bras presque tendus, épaules toujours contre le dossier. Ne verrouille pas les coudes.")],[e("Return","Retour"),e("Come back over 3 seconds, breathing in. The weights must not touch between two reps.","Reviens en 3 secondes en inspirant. Les poids ne doivent pas se poser entre deux répétitions.")]],avoid:[e("Shoulders leaving the pad at the top","Les épaules qui décollent du dossier en haut"),e("Arching to push harder","Se cambrer pour pousser plus fort"),e("Wrists bent backward","Les poignets cassés vers l'arrière")],muscles:[{name:e("Upper chest","Haut des pectoraux"),level:Ve(3)},{name:e("Middle and lower chest","Milieu et bas des pectoraux"),level:Ve(2)},{name:e("Front of the shoulders","Avant des épaules"),level:Ve(2)},{name:e("Triceps","Triceps"),level:Ve(2)}],muscleNote:()=>e("The handles close in as they rise: this is what brings the upper chest in at the end.","Les poignées se rapprochent en montant : c'est ce qui fait travailler le haut des pectoraux jusqu'au bout."),settings:[{kind:"seat",name:e("Seat","Siège"),marks:[...Jn,Ge("seat lever",e("Seat lever","Levier du siège"),40,60)]},{kind:"grip",name:e("Hands","Mains"),title:e("Bar in the heel of the hand","La barre dans le talon de la main"),text:e("The thumb goes round the handle, the wrist stays above the elbow. This way the push goes straight.","Le pouce fait le tour de la poignée, le poignet reste au-dessus du coude. La poussée part droit."),marks:[{draw:"line",from:"elL",to:"wrL"},Ge("handL",e("Thumb closed","Pouce fermé"),0,-60)]},Jt(e)],options:_n(5,-0.07,0.07,[3]),optionsLabel:e("Seat height","Hauteur du siège"),initial:3,verdict:(t)=>{if(t<3)return{tone:"bad",title:e("Seat too low","Siège trop bas"),text:e("The handles start near your neck: the shoulders take over. Raise the seat.","Les poignées partent près du cou : les épaules prennent le dessus. Monte le siège.")};if(t>3)return{tone:"bad",title:e("Seat too high","Siège trop haut"),text:e("The handles start under your chest and the elbows go far back. Lower the seat.","Les poignées partent sous la poitrine et les coudes reculent trop. Baisse le siège.")};return{tone:"good",title:e("Good setting","Bon réglage"),text:e("Handles at the upper chest, elbows under the hands. The notch number may differ on your machine.","Poignées au haut de la poitrine, coudes sous les mains. Le numéro du cran peut changer sur ta machine.")}},otherView:e("Front","Face"),views:{move:{target:[0,0.85,-0.02],around:44,above:13,width:1.7,height:1.75},side:{target:[0,0.8,-0.15],around:90,above:5,width:1.9,height:1.7},other:{target:[-0.1,0.88,0],around:4,above:12,width:1.7,height:1.75},seat:{target:[0.05,0.75,0.02],around:42,above:10,width:1.45,height:1.3},grip:{target:[0.25,0.98,0.05],around:38,above:14,width:0.95,height:0.85},load:Kn,muscles:{target:[0,0.95,-0.05],around:30,above:20,width:1.3,height:1.2}}}}var Hr={0:[2,3,2],15:[2,2,2],30:[3,2,2],45:[2,1,3],60:[1,1,3]};function Bl(e){let t={0:{tone:"plain",title:e("Flat bench","Banc plat"),text:e("The upper, middle and lower chest work about the same.","Le haut, le milieu et le bas des pectoraux travaillent à peu près autant.")},15:{tone:"plain",title:e("Slight incline","Légèrement incliné"),text:e("The upper chest starts to take a little more.","Le haut des pectoraux commence à prendre un peu plus.")},30:{tone:"good",title:e("Good setting","Bon réglage"),text:e("This is where the upper chest works most.","C'est ici que le haut des pectoraux travaille le plus.")},45:{tone:"bad",title:e("A bit high","Un peu haut"),text:e("The front of the shoulders takes over from the chest.","L'avant des épaules prend le dessus sur les pectoraux.")},60:{tone:"bad",title:e("Too high","Trop haut"),text:e("The shoulders do most of the pushing. Keep this angle for them.","Ce sont surtout les épaules qui poussent. Garde cet angle pour elles.")}};return{id:"incline-dumbbell-press",steps:[[e("Start","Départ"),e("Dumbbells on each side of the upper chest, forearms vertical.","Haltères de chaque côté du haut de la poitrine, avant-bras bien verticaux.")],[e("Push","Pousse"),e("Press the dumbbells above your shoulders. Breathe out, over 1 to 2 seconds.","Monte les haltères au-dessus des épaules. Souffle, en 1 à 2 secondes.")],[e("Top","En haut"),e("Arms almost straight, dumbbells close without touching. Shoulders down.","Bras presque tendus, haltères proches sans se toucher. Épaules basses.")],[e("Return","Retour"),e("Lower over 3 seconds, breathing in, elbows slightly tucked, not flared.","Descends en 3 secondes en inspirant, coudes un peu rentrés, pas en croix.")]],avoid:[e("Elbows flared at 90° from the torso","Les coudes écartés à 90° du buste"),e("Hips lifting off the seat","Les fesses qui décollent de l'assise"),e("Wrists bent backward","Les poignets cassés vers l'arrière")],muscles:[{name:e("Upper chest","Haut des pectoraux"),level:(n)=>Hr[n][0]},{name:e("Middle and lower chest","Milieu et bas des pectoraux"),level:(n)=>Hr[n][1]},{name:e("Front of the shoulders","Avant des épaules"),level:(n)=>Hr[n][2]},{name:e("Triceps","Triceps"),level:()=>1}],muscleNote:(n)=>e(`Backrest at ${n}°. Change the angle in Settings to see the effort move. Trend measured with a barbell on 30 trained people, 2020 study.`,`Dossier à ${n}°. Change l'angle dans Réglages pour voir l'effort se déplacer. Tendance mesurée à la barre, 30 pratiquants, étude de 2020.`),settings:[{kind:"angle",name:e("Backrest","Dossier")},{kind:"feet",name:e("Feet","Pieds"),title:e("Flat and firmly planted","À plat, bien ancrés"),text:e("Slide your hips to the back of the seat, then set your feet flat, slightly wider than your hips.","Recule les fesses au fond de l'assise, puis pose les pieds à plat, un peu plus larges que les hanches.")},{kind:"pin",name:e("Pin","Goupille"),title:e("Pull, set, release","Tire, règle, relâche"),text:e("Pull the orange knob, raise the backrest, then release into a hole. Press on the backrest before you lie down.","Tire le bouton orange, lève le dossier, puis relâche dans un trou. Appuie sur le dossier avant de t'allonger.")}],options:[0,15,30,45,60].map((n)=>({value:n,label:`${n}°`,good:n===30})),optionsLabel:e("Backrest angle","Angle du dossier"),initial:30,verdict:(n)=>t[n],otherView:e("Front","Face"),views:{move:{target:[0,0.8,-0.18],around:52,above:15,width:1.75,height:1.75},side:{target:[0,0.76,-0.2],around:90,above:5,width:1.95,height:1.7},other:{target:[0,0.9,-0.2],around:8,above:18,width:1.6,height:2.1},angle:{target:[0,0.62,-0.28],around:82,above:7,width:1.75,height:1.45},feet:{target:[0,0.4,0.18],around:48,above:18,width:1.3,height:1.05},pin:{target:[-0.05,0.3,-0.32],around:-72,above:8,width:0.95,height:0.8},muscles:{target:[0,0.84,-0.3],around:34,above:30,width:1.25,height:1.25}}}}var Ps=[80,82,86,89,94,99,104,110];function kl(e){return{id:"leg-press",steps:[[e("Start","Départ"),e("Back and hips flat against the pad, knees at 90°, feet hip-width apart.","Dos et fesses plaqués au dossier, genoux à 90°, pieds à la largeur des hanches.")],[e("Push","Pousse"),e("Push with the whole foot, heels included. Breathe out, over 1 to 2 seconds.","Pousse avec tout le pied, talons compris. Souffle, en 1 à 2 secondes.")],[e("Top","En haut"),e("Legs almost straight. Keep your knees slightly bent, never locked.","Jambes presque tendues. Garde les genoux un peu fléchis, sans les verrouiller.")],[e("Return","Retour"),e("Come back over 3 seconds, breathing in. The weights must not slam.","Reviens en 3 secondes en inspirant. Les poids ne doivent pas claquer.")]],avoid:[e("Knees falling inward","Les genoux qui rentrent vers l'intérieur"),e("The lower back lifting off the pad","Le bas du dos qui décolle du dossier"),e("Heels lifting off the plate","Les talons qui se soulèvent du plateau")],muscles:[{name:e("Quadriceps","Quadriceps"),level:()=>3},{name:e("Glutes","Fessiers"),level:()=>2},{name:e("Hamstrings","Ischio-jambiers"),level:()=>1},{name:e("Calves","Mollets"),level:()=>1}],muscleNote:()=>e("The quadriceps do most of the work. Feet higher on the plate: the glutes work more.","Les quadriceps font l'essentiel. Pieds plus haut sur le plateau : les fessiers travaillent davantage."),settings:[{kind:"seat",name:e("Seat","Siège")},{kind:"feet",name:e("Feet","Pieds"),title:e("Middle of the plate","Au milieu du plateau"),text:e("Hip-width apart, toes slightly out. The knee follows the foot, and the heel stays down.","À la largeur des hanches, pointes légèrement ouvertes. Le genou suit la direction du pied, et le talon reste collé.")},{kind:"load",name:e("Load","Charge"),title:e("The orange pin","La goupille orange"),text:e("Push it all the way in under the plate you want. Turn it a little to check that it holds.","Enfonce-la à fond sous la plaque voulue. Tourne-la un peu pour vérifier qu'elle est bien prise.")}],options:Ps.map((t,n)=>({value:n+1,label:String(n+1),good:n===3||n===4})),optionsLabel:e("Seat notch","Cran du siège"),initial:4,verdict:(t)=>{let n=Ps[t-1];if(t<4)return{tone:"bad",title:e("Too close","Trop près"),text:e(`Knee at ${n}°: your hips may curl and your lower back lift off. Move the seat back.`,`Genou à ${n}° : le bassin risque de s'enrouler et le bas du dos de décoller. Recule le siège.`)};if(t===4)return{tone:"good",title:e("Good setting","Bon réglage"),text:e(`Knee at ${n}° at the start, back flat. Look for this angle: the number may differ on your machine.`,`Genou à ${n}° au départ, dos à plat. Cherche cet angle : le numéro peut changer sur ta machine.`)};if(t===5)return{tone:"good",title:e("Still good","Encore bon"),text:e(`Knee at ${n}° at the start: a slightly shorter movement, useful if your knees are sensitive.`,`Genou à ${n}° au départ : un peu moins d'amplitude, utile si tes genoux sont sensibles.`)};return{tone:"bad",title:e("Too far","Trop loin"),text:e(`Knee at ${n}°: you lose the lower half of the movement. Bring the seat forward.`,`Genou à ${n}° : tu perds la moitié basse du mouvement. Avance le siège.`)}},otherView:e("Behind","Derrière"),views:{move:{target:[0,0.76,0.22],around:62,above:9,width:2,height:1.75},side:{target:[0,0.74,0.25],around:90,above:4,width:2.05,height:1.75},other:{target:[0,0.85,-0.1],around:151,above:22,width:1.5,height:1.8},seat:{target:[0,0.68,0.12],around:72,above:10,width:1.6,height:1.35},feet:{target:[0,0.82,0.55],around:138,above:24,width:1.05,height:0.95},load:{target:[-0.12,0.55,1.02],around:-68,above:10,width:1.15,height:1.15},muscles:{target:[0,0.8,0.15],around:64,above:14,width:1.65,height:1.4}}}}var zl=(e)=>[{draw:"line",from:{at:"kneeL",by:[0.07,0,0]},to:"axle"},{draw:"dot",at:{at:"kneeL",by:[0.07,0,0]}},Ge("axle",e("Axis of the machine","Axe de la machine"),-36,-78),Ge("back knob",e("Backrest knob","Bouton du dossier"),40,58)];function Hl(e){return{options:_n(5,-0.06,0.06,[3]),optionsLabel:e("Backrest notch","Cran du dossier"),initial:3,verdict:(t)=>{if(t<3)return{tone:"bad",title:e("Too far back","Trop reculé"),text:e("Your knee is behind the axis: the roller slides and pulls on the joint. Bring the backrest forward.","Ton genou est derrière l'axe : le boudin glisse et tire sur l'articulation. Avance le dossier.")};if(t>3)return{tone:"bad",title:e("Too far forward","Trop avancé"),text:e("Your knee goes past the axis and your thighs lack support. Move the backrest back.","Ton genou dépasse l'axe et tes cuisses manquent d'appui. Recule le dossier.")};return{tone:"good",title:e("Good setting","Bon réglage"),text:e("The knee faces the axis of the machine: both turn together. The number may differ on yours.","Le genou est en face de l'axe de la machine : les deux tournent ensemble. Le numéro peut changer sur la tienne.")}}}}function Gl(e){return{id:"leg-curl",path:"roller",steps:[[e("Start","Départ"),e("Legs almost straight, roller just above the heels, thighs held by the pad.","Jambes presque tendues, boudin juste au-dessus des talons, cuisses bloquées par l'appui.")],[e("Curl","Plie"),e("Pull your heels under the seat. Breathe out, over 1 to 2 seconds.","Tire les talons sous le siège. Souffle, en 1 à 2 secondes.")],[e("Bottom","En bas"),e("Knees bent past 90°, hips still on the seat. Squeeze for half a second.","Genoux pliés au-delà de 90°, fesses toujours sur le siège. Contracte une demi-seconde.")],[e("Return","Retour"),e("Let your legs rise over 3 seconds, breathing in, without locking your knees.","Laisse remonter les jambes en 3 secondes en inspirant, sans verrouiller les genoux.")]],avoid:[e("Hips lifting off the seat","Les fesses qui décollent du siège"),e("Letting the weights pull the legs up fast","Laisser les poids relever les jambes d'un coup"),e("Pulling hard on the handles","Tirer fort sur les poignées")],muscles:[{name:e("Hamstrings","Ischio-jambiers"),level:Ve(3)},{name:e("Calves","Mollets"),level:Ve(1)}],muscleNote:()=>e("Seated, the hamstrings are stretched at the hip: they work from a long position.","Assis, les ischio-jambiers sont étirés à la hanche : ils travaillent en position longue."),settings:[{kind:"back",name:e("Backrest","Dossier"),marks:zl(e)},{kind:"roller",name:e("Rollers","Boudins"),title:e("Above the heels, on the thighs","Au-dessus des talons, sur les cuisses"),text:e("The lower roller sits behind the ankles, not under the calves. The upper one holds the thighs just above the knees.","Le boudin du bas se place derrière les chevilles, pas sous les mollets. Celui du haut bloque les cuisses au-dessus des genoux."),marks:[Ge("roller",e("Behind the ankles","Derrière les chevilles"),20,66)]},Jt(e)],...Hl(e),otherView:e("Front","Face"),views:{move:{target:[0,0.75,0.22],around:62,above:11,width:1.75,height:1.6},side:{target:[0,0.74,0.28],around:90,above:4,width:1.85,height:1.6},other:{target:[-0.1,0.78,0.2],around:22,above:14,width:1.55,height:1.6},back:{target:[0.05,0.7,0.2],around:82,above:7,width:1.5,height:1.2},roller:{target:[0,0.66,0.5],around:74,above:10,width:1.35,height:1},load:Kn,muscles:{target:[0,0.6,0.3],around:104,above:-2,width:1.35,height:1.05}}}}function Vl(e){return{id:"leg-extension",path:"roller",steps:[[e("Start","Départ"),e("Back against the backrest, knees at 90°, roller on the ankles, hands on the handles.","Dos plaqué au dossier, genoux à 90°, boudin sur les chevilles, mains sur les poignées.")],[e("Raise","Monte"),e("Straighten your legs without swinging. Breathe out, over 1 to 2 seconds.","Tends les jambes sans élan. Souffle, en 1 à 2 secondes.")],[e("Top","En haut"),e("Legs almost straight, thighs squeezed for half a second. Do not lock hard.","Jambes presque tendues, cuisses contractées une demi-seconde. Ne verrouille pas sec.")],[e("Return","Retour"),e("Lower over 3 seconds, breathing in. The weights must not slam.","Descends en 3 secondes en inspirant. Les poids ne doivent pas claquer.")]],avoid:[e("Throwing the weight with a kick","Lancer la charge d'un coup de pied"),e("Hips lifting off the seat","Les fesses qui décollent du siège"),e("Going on if the front of the knee hurts","Continuer si l'avant du genou fait mal")],muscles:[{name:e("Quadriceps","Quadriceps"),level:Ve(3)}],muscleNote:()=>e("Only the quadriceps work here: neither the glutes nor the hamstrings help.","Seuls les quadriceps travaillent ici : ni les fessiers ni les ischio-jambiers n'aident."),settings:[{kind:"back",name:e("Backrest","Dossier"),marks:zl(e)},{kind:"roller",name:e("Roller","Boudin"),title:e("On the ankles","Sur les chevilles"),text:e("The roller sits just above the foot. On the toes or halfway up the shin, it slides and presses badly.","Le boudin se place juste au-dessus du pied. Sur les orteils ou au milieu du tibia, il glisse et appuie mal."),marks:[Ge("roller",e("Above the foot","Au-dessus du pied"),-20,-70)]},Jt(e)],...Hl(e),otherView:e("Front","Face"),views:{move:{target:[0,0.75,0.22],around:60,above:11,width:1.75,height:1.6},side:{target:[0,0.74,0.28],around:90,above:4,width:1.85,height:1.6},other:{target:[-0.1,0.78,0.2],around:22,above:14,width:1.55,height:1.6},back:{target:[0.05,0.7,0.2],around:82,above:7,width:1.5,height:1.2},roller:{target:[0,0.5,0.42],around:64,above:10,width:1.25,height:0.95},load:Kn,muscles:{target:[0,0.72,0.3],around:52,above:24,width:1.35,height:1.15}}}}function Wl(e){let t={1:{tone:"bad",title:e("Feet too low","Pieds trop bas"),text:e("The knees go far forward and the heels want to lift. Move your feet up.","Les genoux partent loin devant et les talons veulent se lever. Monte les pieds.")},2:{tone:"good",title:e("Good setting","Bon réglage"),text:e("Feet in the middle of the plate, hip-width apart: heels stay down all the way.","Pieds au milieu du plateau, à la largeur des hanches : les talons restent collés jusqu'en bas.")},3:{tone:"plain",title:e("Feet high","Pieds hauts"),text:e("The glutes and hamstrings take more. Easier on the knees, but the quadriceps work less.","Les fessiers et les ischio-jambiers prennent plus. Plus doux pour les genoux, moins pour les quadriceps.")}},n={1:[3,1],2:[3,2],3:[2,3]};return{id:"hack-squat",downFirst:!0,path:"hips",steps:[[e("Start","Départ"),e("Back and shoulders against the pads, legs almost straight, safety stops released.","Dos et épaules plaqués aux appuis, jambes presque tendues, sécurités ouvertes.")],[e("Lower","Descends"),e("Bend your knees over 3 seconds, breathing in. They follow the direction of your toes.","Plie les genoux en 3 secondes en inspirant. Ils suivent la direction des pointes de pied.")],[e("Bottom","En bas"),e("Thighs level with the plate or a little lower, lower back still flat on the pad.","Cuisses parallèles au plateau ou un peu plus bas, bas du dos toujours collé au dossier.")],[e("Push","Pousse"),e("Push the plate with your whole foot, breathing out. Stop before your knees lock.","Pousse le plateau avec tout le pied en soufflant. Arrête-toi avant de verrouiller les genoux.")]],avoid:[e("The lower back curling at the bottom","Le bas du dos qui s'enroule en bas"),e("Heels lifting off the plate","Les talons qui se soulèvent du plateau"),e("Knees falling inward","Les genoux qui rentrent vers l'intérieur")],muscles:[{name:e("Quadriceps","Quadriceps"),level:(i)=>n[i][0]},{name:e("Glutes","Fessiers"),level:(i)=>n[i][1]},{name:e("Hamstrings","Ischio-jambiers"),level:Ve(1)},{name:e("Calves","Mollets"),level:Ve(1)}],muscleNote:()=>e("Change the place of your feet in Settings to see the effort move.","Change la place des pieds dans Réglages pour voir l'effort se déplacer."),settings:[{kind:"feet",name:e("Feet","Pieds"),marks:[Ge({at:"ankL",by:[0,-0.06,0.08]},e("Your feet","Tes pieds"),30,-80),{draw:"line",from:"hipL",to:"ankL",dashed:!0}]},{kind:"chest",name:e("Shoulders","Épaules"),title:e("Under the pads, neck free","Sous les appuis, cou dégagé"),text:e("The pads rest on the shoulders, not on the neck. Hold the handles, elbows down, without pulling.","Les appuis se posent sur les épaules, pas sur le cou. Tiens les poignées, coudes bas, sans tirer."),marks:[Ge({at:"shL",by:[-0.05,0.08,0]},e("Shoulder pad","Appui d'épaule"),60,-56)]},{kind:"load",name:e("Load","Charge"),title:e("The same on both sides","Autant des deux côtés"),text:e("Slide the same plates on each side, big ones first. Try the movement empty before you load.","Enfile les mêmes disques de chaque côté, les gros d'abord. Essaie le geste à vide avant de charger."),marks:[Ge([0.5,1.2,-0.5],e("Plates","Disques"),0,-72)]}],options:[1,2,3].map((i)=>({value:i,label:[e("Low","Bas"),e("Middle","Milieu"),e("High","Haut")][i-1],good:i===2,at:[-0.1,0,0.1][i-1]})),optionsLabel:e("Place of the feet","Place des pieds"),initial:2,verdict:(i)=>t[i],otherView:e("Front","Face"),views:{move:{target:[0,0.88,0],around:48,above:11,width:1.8,height:1.85},side:{target:[0,0.86,-0.18],around:90,above:4,width:2.35,height:1.8},other:{target:[0,0.9,0],around:6,above:12,width:1.6,height:1.85},feet:{target:[0,0.6,0.3],around:62,above:13,width:1.5,height:1.3},chest:{target:[0,1.35,-0.3],around:32,above:14,width:1.2,height:0.95},load:{target:[0.15,1.1,-0.35],around:64,above:10,width:1.35,height:1.15},muscles:{target:[0,0.72,0.1],around:58,above:10,width:1.55,height:1.4}}}}function Xl(e){return{id:"shoulder-press",path:"handL",cues:[{draw:"line",from:"elL",to:"wrL"}],steps:[[e("Start","Départ"),e("Handles level with your shoulders, elbows under your hands, back against the pad.","Poignées à hauteur des épaules, coudes sous les mains, dos plaqué au dossier.")],[e("Push","Pousse"),e("Press upwards: the arms close by themselves. Breathe out, over 1 to 2 seconds.","Pousse vers le haut : les bras se referment seuls. Souffle, en 1 à 2 secondes.")],[e("Top","En haut"),e("Arms almost straight, without locking your elbows. Keep your neck free.","Bras presque tendus, sans verrouiller les coudes. Garde le cou dégagé.")],[e("Return","Retour"),e("Come down over 3 seconds, breathing in, until your hands are back at your shoulders.","Descends en 3 secondes en inspirant, jusqu'à ramener les mains aux épaules.")]],avoid:[e("Arching the lower back","Creuser le bas du dos"),e("Shrugging towards the ears","Hausser les épaules vers les oreilles"),e("Coming down too low if the shoulder pinches","Descendre trop bas si l'épaule pince")],muscles:[{name:e("Front of the shoulders","Avant des épaules"),level:Ve(3)},{name:e("Side of the shoulders","Côté des épaules"),level:Ve(2)},{name:e("Triceps","Triceps"),level:Ve(2)},{name:e("Upper chest","Haut des pectoraux"),level:Ve(1)}],muscleNote:()=>e("The shoulders start the push, the triceps finish it when the arms straighten.","Les épaules lancent la poussée, les triceps la terminent quand les bras se tendent."),settings:[{kind:"seat",name:e("Seat","Siège"),marks:[...Jn,Ge("seat lever",e("Seat lever","Levier du siège"),40,60)]},{kind:"grip",name:e("Hands","Mains"),title:e("Wrist above the elbow","Le poignet au-dessus du coude"),text:e("From the front, the forearm stays vertical. If the elbow drifts inward or outward, change your grip.","De face, l'avant-bras reste vertical. Si le coude part vers l'intérieur ou l'extérieur, change de prise."),marks:[{draw:"line",from:"elL",to:"wrL"},Ge("elL",e("Elbow under the hand","Coude sous la main"),0,64)]},Jt(e)],options:_n(5,-0.07,0.07,[3]),optionsLabel:e("Seat height","Hauteur du siège"),initial:3,verdict:(t)=>{if(t<3)return{tone:"bad",title:e("Seat too low","Siège trop bas"),text:e("The handles start near your ears: you lose the bottom of the movement. Raise the seat.","Les poignées partent près des oreilles : tu perds le bas du mouvement. Monte le siège.")};if(t>3)return{tone:"bad",title:e("Seat too high","Siège trop haut"),text:e("The handles start below your shoulders, which are pulled back. Lower the seat.","Les poignées partent sous les épaules, qui sont tirées en arrière. Baisse le siège.")};return{tone:"good",title:e("Good setting","Bon réglage"),text:e("Handles level with the shoulders. The notch number may differ on your machine.","Poignées à hauteur des épaules. Le numéro du cran peut changer sur ta machine.")}},otherView:e("Front","Face"),views:{move:{target:[0,0.95,-0.02],around:42,above:11,width:1.7,height:1.95},side:{target:[0,0.92,-0.15],around:90,above:5,width:1.9,height:1.9},other:{target:[-0.1,0.98,0],around:4,above:8,width:1.7,height:1.95},seat:{target:[0.05,0.85,0.02],around:38,above:8,width:1.45,height:1.35},grip:{target:[0.2,1.08,0.08],around:16,above:8,width:1,height:0.9},load:Kn,muscles:{target:[0,1.12,0],around:32,above:14,width:1.35,height:1.3}}}}function ql(e){let t={90:{tone:"plain",title:e("Straight up","Tout droit"),text:e("Possible, but the lower back arches more easily. One notch back is more comfortable.","Possible, mais le bas du dos se creuse plus facilement. Un cran en arrière est plus confortable.")},80:{tone:"good",title:e("Good setting","Bon réglage"),text:e("Almost upright: the shoulders push and the back stays supported.","Presque droit : les épaules poussent et le dos reste soutenu.")},70:{tone:"plain",title:e("A bit low","Un peu couché"),text:e("The upper chest starts to help. Fine if your shoulders are sensitive.","Le haut des pectoraux commence à aider. Ça va si tes épaules sont sensibles.")},60:{tone:"bad",title:e("Too low","Trop couché"),text:e("This is becoming an incline press: the chest takes work from the shoulders.","Ça devient un développé incliné : les pectoraux prennent du travail aux épaules.")}},n={90:[3,2,1],80:[3,2,1],70:[3,2,2],60:[3,1,2]};return{id:"shoulder-press-dumbbell",path:"handL",cues:[{draw:"line",from:"elL",to:"wrL"},Ge("elL",e("Forearm vertical","Avant-bras vertical"),34,56)],steps:[[e("Start","Départ"),e("Dumbbells at ear height, palms forward, elbows under your wrists and slightly in front.","Haltères à hauteur des oreilles, paumes vers l'avant, coudes sous les poignets et un peu devant.")],[e("Push","Pousse"),e("Press up, letting the dumbbells come closer. Breathe out, over 1 to 2 seconds.","Monte en laissant les haltères se rapprocher. Souffle, en 1 à 2 secondes.")],[e("Top","En haut"),e("Arms almost straight above your head. The dumbbells do not touch.","Bras presque tendus au-dessus de la tête. Les haltères ne se touchent pas.")],[e("Return","Retour"),e("Lower over 3 seconds, breathing in, back to ear height.","Descends en 3 secondes en inspirant, jusqu'à la hauteur des oreilles.")]],avoid:[e("Arching the lower back","Creuser le bas du dos"),e("Elbows pulled straight out to the sides","Les coudes tirés franchement sur les côtés"),e("Banging the dumbbells together","Cogner les haltères l'un contre l'autre")],muscles:[{name:e("Front of the shoulders","Avant des épaules"),level:(i)=>n[i][0]},{name:e("Side of the shoulders","Côté des épaules"),level:(i)=>n[i][1]},{name:e("Triceps","Triceps"),level:Ve(2)},{name:e("Upper chest","Haut des pectoraux"),level:(i)=>n[i][2]}],muscleNote:(i)=>e(`Backrest at ${i}°. The further it leans back, the more the chest helps.`,`Dossier à ${i}°. Plus il est couché, plus les pectoraux aident.`),settings:[{kind:"angle",name:e("Backrest","Dossier"),marks:[{draw:"lean",at:[0.19,0.5,-0.08]}]},{kind:"pin",name:e("Pin","Goupille"),title:e("Pull, set, release","Tire, règle, relâche"),text:e("Pull the orange knob, move the backrest, then release into a hole. Lean on it before picking up the weights.","Tire le bouton orange, bouge le dossier, puis relâche dans un trou. Appuie-toi dessus avant de prendre les haltères."),marks:[Ge("back pin",e("Pin","Goupille"),40,62)]},{kind:"feet",name:e("Feet","Pieds"),title:e("Flat and firmly planted","À plat, bien ancrés"),text:e("Feet slightly wider than your hips. To lift the dumbbells, rest them on your thighs and push with your knees.","Pieds un peu plus larges que les hanches. Pour monter les haltères, pose-les sur les cuisses et aide-toi des genoux."),marks:[Ge({at:"ankL",by:[0,-0.05,0.1]},e("Foot flat","Pied à plat"),30,-76)]}],options:[90,80,70,60].map((i)=>({value:i,label:`${i}°`,good:i===80,at:90-i})),optionsLabel:e("Backrest angle","Angle du dossier"),initial:80,verdict:(i)=>t[i],otherView:e("Front","Face"),views:{move:{target:[0,0.95,0.02],around:38,above:10,width:1.6,height:1.95},side:{target:[0,0.92,0],around:90,above:5,width:1.7,height:1.9},other:{target:[0,0.98,0],around:0,above:6,width:1.5,height:1.95},angle:{target:[0,0.78,-0.02],around:84,above:6,width:1.55,height:1.45},pin:{target:[0.05,0.42,-0.1],around:72,above:8,width:1.05,height:0.85},feet:{target:[0,0.4,0.25],around:44,above:16,width:1.3,height:1.05},muscles:{target:[0,1.12,0],around:30,above:14,width:1.35,height:1.3}}}}var Fu={"leg-press":kl,"incline-dumbbell-press":Bl,"pec-fly":Ul,"cable-fly":Fl,"incline-machine-press":Ol,"shoulder-press":Xl,"shoulder-press-dumbbell":ql,"lat-pulldown":Pl,"cable-pulldown":Ll,"seated-row":Dl,"cable-row":Nl,"hack-squat":Wl,"leg-curl":Gl,"leg-extension":Vl,"triceps-rope":Sl,"triceps-bar":Ml,"hammer-curl":El,"curl-bar":Tl};function Yl(e,t){return Fu[e]((n,i)=>t==="fr"?i:n)}function $l(e){let t=(n,i)=>e==="fr"?i:n;return{move:t("Movement","Mouvement"),settings:t("Settings","Réglages"),muscles:t("Muscles","Muscles"),side:t("Side","Côté"),avoid:t("Avoid","À éviter"),play:t("Play","Lecture"),pause:t("Pause","Pause"),progress:t("Position in the movement","Avancement du mouvement"),stage:t("3D view of the exercise, turn it with your finger","Vue 3D de l'exercice, à faire tourner du doigt"),loading:t("Preparing the 3D view","Préparation de la vue 3D"),failed:t("The 3D view could not start on this device.","La vue 3D n'a pas pu démarrer sur cet appareil."),levels:["",t("Light","Léger"),t("Medium","Moyen"),t("Strong","Fort")],seatLever:t("Seat lever","Levier du siège"),pin:t("Pin","Goupille"),heelDown:t("Heel down","Talon collé"),footFlat:t("Foot flat","Pied à plat"),forearm:t("Forearm vertical","Avant-bras vertical")}}var Ou={float32:Float32Array,float16:Uint16Array,uint16:Uint16Array,uint8:Uint8Array,int8:Int8Array};class ts{source;buffer;constructor(e,t){this.source=e;this.buffer=t}static async open(e){let t=Uint8Array.from(atob(e.bin),(i)=>i.charCodeAt(0)),n=new Blob([t]).stream().pipeThrough(new DecompressionStream("gzip"));return new ts(e,await new Response(n).arrayBuffer())}get meta(){return this.source.meta}shape(e){return this.entry(e)[2]}array(e){let[t,n,i]=this.entry(e);return new Ou[n](this.buffer,t,i.reduce((s,r)=>s*r,1))}picture(e){let t=this.source.pictures[e];if(!t)throw Error(`picture ${e} is missing`);return t}entry(e){let t=this.source.head[e];if(!t)throw Error(`array ${e} is missing`);return t}}var jn=5.6,Si=(e,t,n)=>Math.min(n,Math.max(t,e)),Ls=(e)=>e*e*(3-2*e);class Gr{downFirst;phases;stepTimes;go;back;constructor(e=!1){this.downFirst=e;this.go=e?3:1.6,this.back=e?1.6:3;let[t,n,i]=[this.go,this.go+0.5,this.go+0.5+this.back];this.phases=[{phase:"go",from:0,to:t},{phase:"end",from:t,to:n},{phase:"back",from:n,to:i},{phase:"start",from:i,to:5.6}],this.stepTimes=[0,this.go/2,t+0.25,(n+i)/2]}at(e){let t=(e%5.6+5.6)%5.6,n=this.go+0.5;if(t<this.go)return{amount:Ls(t/this.go),phase:"go"};if(t<n)return{amount:1,phase:"end"};if(t<n+this.back)return{amount:1-Ls((t-n)/this.back),phase:"back"};return{amount:0,phase:"start"}}strength(e){if(e==="end"||e==="start")return 0.7;return e==="go"===this.downFirst?0.82:1}stepAt(e){let t=e%5.6,n=this.go+0.5;if(t<0.12||t>=n+this.back)return 0;if(t<this.go-0.05)return 1;return t<n+0.05?2:3}}var Mc="188",Gn={LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2},Vn={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},wc=0,ua=1,Ec=2;var ri=1,Tc=2,Hi=3,Gi=0,Dt=1,Bt=2,ai=0,ls=1,da=2,fa=3,pa=4,Ac=5;var Vi=100,Rc=101,Cc=102,Pc=103,Lc=104,Ic=200,Dc=201,Nc=202,Uc=203,Fc=204,Oc=205,Bc=206,kc=207,zc=208,Hc=209,Gc=210,Vc=211,Wc=212,Xc=213,qc=214,Yc=0,$c=1,Zc=2,ma=3,Jc=4,Kc=5,jc=6,Qc=7,eh=0,th=1,nh=2,yn=0,ga=1,_a=2,xa=3,va=4,ya=5,ba=6,cs=7;var oi=301,Wn=302,li=303,hs=304,sr=1000,rr=1001,ih=1002,$t=1003,ar=1004;var Sa=1005;var zt=1006,sh=1007;var Wi=1008;var fn=1009,rh=1010,ah=1011,us=1012,Ma=1013,Xn=1014,bn=1015,en=1016,wa=1017,Ea=1018,ci=1020,oh=35902,lh=35899,ch=1021,hh=1022,pn=1023,hi=1026,Nn=1027,uh=1028,Ta=1029,ui=1030,Aa=1031;var Ra=1033,or=33776,lr=33777,cr=33778,hr=33779,Ca=35840,Pa=35841,La=35842,Ia=35843,Da=36196,Na=37492,Ua=37496,Fa=37488,Oa=37489,ur=37490,Ba=37491,ka=37808,za=37809,Ha=37810,Ga=37811,Va=37812,Wa=37813,Xa=37814,qa=37815,Ya=37816,$a=37817,Za=37818,Ja=37819,Ka=37820,ja=37821,Qa=36492,eo=36494,to=36495,no=36283,io=36284,dr=36285,so=36286;var ro=0,dh=1,Un="",fr="srgb",ao="srgb-linear",oo="linear",st="srgb";var fh=512,ph=513,mh=514,lo=515,gh=516,_h=517,co=518,ho=519;var uo=35048;var fo="300 es",po=2000;function Bu(e){for(let t=e.length-1;t>=0;--t)if(e[t]>=65535)return!0;return!1}var ku={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};if(typeof Float16Array<"u")ku.Float16Array=Float16Array;function zu(e){return ArrayBuffer.isView(e)&&!(e instanceof DataView)}function Bi(e){return document.createElementNS("http://www.w3.org/1999/xhtml",e)}function xh(){let e=Bi("canvas");return e.style.display="block",e}var Zl={},ki=null;function mo(...e){let t="THREE."+e.shift();if(ki)ki("log",t,...e);else console.log(t,...e)}function vh(e){let t=e[0];if(typeof t==="string"&&t.startsWith("TSL:")){let n=e[1];if(n&&n.isStackTrace)e[0]+=" "+n.getLocation();else e[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return e}function Le(...e){e=vh(e);let t="THREE."+e.shift();if(ki)ki("warn",t,...e);else{let n=e[0];if(n&&n.isStackTrace)console.warn(n.getError(t));else console.warn(t,...e)}}function Pe(...e){e=vh(e);let t="THREE."+e.shift();if(ki)ki("error",t,...e);else{let n=e[0];if(n&&n.isStackTrace)console.error(n.getError(t));else console.error(t,...e)}}function Qt(...e){let t=e.join(" ");if(t in Zl)return;Zl[t]=!0,Le(...e)}function yh(e,t,n){return new Promise(function(i,s){function r(){switch(e.clientWaitSync(t,e.SYNC_FLUSH_COMMANDS_BIT,0)){case e.WAIT_FAILED:s();break;case e.TIMEOUT_EXPIRED:setTimeout(r,n);break;default:i()}}setTimeout(r,n)})}var bh={[0]:0,[2]:6,[4]:4,[3]:5,[1]:1,[6]:2,[7]:7,[5]:3};class Sn{addEventListener(e,t){if(this._listeners===void 0)this._listeners={};let n=this._listeners;if(n[e]===void 0)n[e]=[];if(n[e].indexOf(t)===-1)n[e].push(t)}hasEventListener(e,t){let n=this._listeners;if(n===void 0)return!1;return n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let i=n[e];if(i!==void 0){let s=i.indexOf(t);if(s!==-1)i.splice(s,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let i=n.slice(0);for(let s=0,r=i.length;s<r;s++)i[s].call(this,e);e.target=null}}}var Lt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Jl=1234567,as=Math.PI/180,zi=180/Math.PI;function Xi(){let e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(Lt[e&255]+Lt[e>>8&255]+Lt[e>>16&255]+Lt[e>>24&255]+"-"+Lt[t&255]+Lt[t>>8&255]+"-"+Lt[t>>16&15|64]+Lt[t>>24&255]+"-"+Lt[n&63|128]+Lt[n>>8&255]+"-"+Lt[n>>16&255]+Lt[n>>24&255]+Lt[i&255]+Lt[i>>8&255]+Lt[i>>16&255]+Lt[i>>24&255]).toLowerCase()}function ke(e,t,n){return Math.max(t,Math.min(n,e))}function go(e,t){return(e%t+t)%t}function Hu(e,t,n,i,s){return i+(e-t)*(s-i)/(n-t)}function Gu(e,t,n){if(e!==t)return(n-e)/(t-e);else return 0}function os(e,t,n){return(1-n)*e+n*t}function Vu(e,t,n,i){return os(e,t,1-Math.exp(-n*i))}function Wu(e,t=1){return t-Math.abs(go(e,t*2)-t)}function Xu(e,t,n){if(e<=t)return 0;if(e>=n)return 1;return e=(e-t)/(n-t),e*e*(3-2*e)}function qu(e,t,n){if(e<=t)return 0;if(e>=n)return 1;return e=(e-t)/(n-t),e*e*e*(e*(e*6-15)+10)}function Yu(e,t){return e+Math.floor(Math.random()*(t-e+1))}function $u(e,t){return e+Math.random()*(t-e)}function Zu(e){return e*(0.5-Math.random())}function Ju(e){if(e!==void 0)Jl=e;let t=Jl+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function Ku(e){return e*as}function ju(e){return e*zi}function Qu(e){return e>0&&Number.isInteger(e)&&2**Math.round(Math.log2(e))===e}function ed(e){return Math.pow(2,Math.ceil(Math.log2(e)))}function ds(e){return Math.pow(2,Math.floor(Math.log2(e)))}function td(e,t,n,i,s){let{cos:r,sin:a}=Math,o=r(n/2),l=a(n/2),c=r((t+i)/2),h=a((t+i)/2),u=r((t-i)/2),d=a((t-i)/2),m=r((i-t)/2),v=a((i-t)/2);switch(s){case"XYX":e.set(o*h,l*u,l*d,o*c);break;case"YZY":e.set(l*d,o*h,l*u,o*c);break;case"ZXZ":e.set(l*u,l*d,o*h,o*c);break;case"XZX":e.set(o*h,l*v,l*m,o*c);break;case"YXY":e.set(l*m,o*h,l*v,o*c);break;case"ZYZ":e.set(l*v,l*m,o*h,o*c);break;default:Le("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+s)}}function _o(e){switch(e.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Sh(e,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return e;let n=_o(t);if(n===void 0)throw Error("THREE.MathUtils: Invalid component type.");return Math.max(e/n,-1)}function Mh(e,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return e;let n=_o(t);if(n===void 0)throw Error("THREE.MathUtils: Invalid component type.");return Math.round(e*n)}var xo={DEG2RAD:as,RAD2DEG:zi,generateUUID:Xi,clamp:ke,euclideanModulo:go,mapLinear:Hu,inverseLerp:Gu,lerp:os,damp:Vu,pingpong:Wu,smoothstep:Xu,smootherstep:qu,randInt:Yu,randFloat:$u,randFloatSpread:Zu,seededRandom:Ju,degToRad:Ku,radToDeg:ju,isPowerOfTwo:Qu,ceilPowerOfTwo:ed,floorPowerOfTwo:ds,setQuaternionFromProperEuler:td,normalize:Mh,denormalize:Sh};class Ae{static{this.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6],this.y=i[1]*t+i[4]*n+i[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=ke(this.x,e.x,t.x),this.y=ke(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=ke(this.x,e,t),this.y=ke(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ke(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(ke(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),i=Math.sin(t),s=this.x-e.x,r=this.y-e.y;return this.x=s*n-r*i+e.x,this.y=s*i+r*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class Ht{constructor(e=0,t=0,n=0,i=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=i}static slerpFlat(e,t,n,i,s,r,a){let o=n[i+0],l=n[i+1],c=n[i+2],h=n[i+3],u=s[r+0],d=s[r+1],m=s[r+2],v=s[r+3];if(h!==v||o!==u||l!==d||c!==m){let S=o*u+l*d+c*m+h*v;if(S<0)u=-u,d=-d,m=-m,v=-v,S=-S;let p=1-a;if(S<0.9995){let g=Math.acos(S),w=Math.sin(g);p=Math.sin(p*g)/w,a=Math.sin(a*g)/w,o=o*p+u*a,l=l*p+d*a,c=c*p+m*a,h=h*p+v*a}else{o=o*p+u*a,l=l*p+d*a,c=c*p+m*a,h=h*p+v*a;let g=1/Math.sqrt(o*o+l*l+c*c+h*h);o*=g,l*=g,c*=g,h*=g}}e[t]=o,e[t+1]=l,e[t+2]=c,e[t+3]=h}static multiplyQuaternionsFlat(e,t,n,i,s,r){let a=n[i],o=n[i+1],l=n[i+2],c=n[i+3],h=s[r],u=s[r+1],d=s[r+2],m=s[r+3];return e[t]=a*m+c*h+o*d-l*u,e[t+1]=o*m+c*u+l*h-a*d,e[t+2]=l*m+c*d+a*u-o*h,e[t+3]=c*m-a*h-o*u-l*d,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,i){return this._x=e,this._y=t,this._z=n,this._w=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let{_x:n,_y:i,_z:s,_order:r}=e,{cos:a,sin:o}=Math,l=a(n/2),c=a(i/2),h=a(s/2),u=o(n/2),d=o(i/2),m=o(s/2);switch(r){case"XYZ":this._x=u*c*h+l*d*m,this._y=l*d*h-u*c*m,this._z=l*c*m+u*d*h,this._w=l*c*h-u*d*m;break;case"YXZ":this._x=u*c*h+l*d*m,this._y=l*d*h-u*c*m,this._z=l*c*m-u*d*h,this._w=l*c*h+u*d*m;break;case"ZXY":this._x=u*c*h-l*d*m,this._y=l*d*h+u*c*m,this._z=l*c*m+u*d*h,this._w=l*c*h-u*d*m;break;case"ZYX":this._x=u*c*h-l*d*m,this._y=l*d*h+u*c*m,this._z=l*c*m-u*d*h,this._w=l*c*h+u*d*m;break;case"YZX":this._x=u*c*h+l*d*m,this._y=l*d*h+u*c*m,this._z=l*c*m-u*d*h,this._w=l*c*h-u*d*m;break;case"XZY":this._x=u*c*h-l*d*m,this._y=l*d*h-u*c*m,this._z=l*c*m+u*d*h,this._w=l*c*h+u*d*m;break;default:Le("Quaternion: .setFromEuler() encountered an unknown order: "+r)}if(t===!0)this._onChangeCallback();return this}setFromAxisAngle(e,t){let n=t/2,i=Math.sin(n);return this._x=e.x*i,this._y=e.y*i,this._z=e.z*i,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],i=t[4],s=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10],u=n+a+h;if(u>0){let d=0.5/Math.sqrt(u+1);this._w=0.25/d,this._x=(c-o)*d,this._y=(s-l)*d,this._z=(r-i)*d}else if(n>a&&n>h){let d=2*Math.sqrt(1+n-a-h);this._w=(c-o)/d,this._x=0.25*d,this._y=(i+r)/d,this._z=(s+l)/d}else if(a>h){let d=2*Math.sqrt(1+a-n-h);this._w=(s-l)/d,this._x=(i+r)/d,this._y=0.25*d,this._z=(o+c)/d}else{let d=2*Math.sqrt(1+h-n-a);this._w=(r-i)/d,this._x=(s+l)/d,this._y=(o+c)/d,this._z=0.25*d}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;if(n<0.00000001)if(n=0,Math.abs(e.x)>Math.abs(e.z))this._x=-e.y,this._y=e.x,this._z=0,this._w=n;else this._x=0,this._y=-e.z,this._z=e.y,this._w=n;else this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n;return this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(ke(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let i=Math.min(1,t/n);return this.slerp(e,i),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();if(e===0)this._x=0,this._y=0,this._z=0,this._w=1;else e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e;return this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let{_x:n,_y:i,_z:s,_w:r}=e,{_x:a,_y:o,_z:l,_w:c}=t;return this._x=n*c+r*a+i*l-s*o,this._y=i*c+r*o+s*a-n*l,this._z=s*c+r*l+n*o-i*a,this._w=r*c-n*a-i*o-s*l,this._onChangeCallback(),this}slerp(e,t){let{_x:n,_y:i,_z:s,_w:r}=e,a=this.dot(e);if(a<0)n=-n,i=-i,s=-s,r=-r,a=-a;let o=1-t;if(a<0.9995){let l=Math.acos(a),c=Math.sin(l);o=Math.sin(o*l)/c,t=Math.sin(t*l)/c,this._x=this._x*o+n*t,this._y=this._y*o+i*t,this._z=this._z*o+s*t,this._w=this._w*o+r*t,this._onChangeCallback()}else this._x=this._x*o+n*t,this._y=this._y*o+i*t,this._z=this._z*o+s*t,this._w=this._w*o+r*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),i=Math.sqrt(1-n),s=Math.sqrt(n);return this.set(i*Math.sin(e),i*Math.cos(e),s*Math.sin(t),s*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class D{static{this.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){if(n===void 0)n=this.z;return this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Kl.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Kl.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,i=this.z,s=e.elements;return this.x=s[0]*t+s[3]*n+s[6]*i,this.y=s[1]*t+s[4]*n+s[7]*i,this.z=s[2]*t+s[5]*n+s[8]*i,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,s=e.elements,r=1/(s[3]*t+s[7]*n+s[11]*i+s[15]);return this.x=(s[0]*t+s[4]*n+s[8]*i+s[12])*r,this.y=(s[1]*t+s[5]*n+s[9]*i+s[13])*r,this.z=(s[2]*t+s[6]*n+s[10]*i+s[14])*r,this}applyQuaternion(e){let t=this.x,n=this.y,i=this.z,{x:s,y:r,z:a,w:o}=e,l=2*(r*i-a*n),c=2*(a*t-s*i),h=2*(s*n-r*t);return this.x=t+o*l+r*h-a*c,this.y=n+o*c+a*l-s*h,this.z=i+o*h+s*c-r*l,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,i=this.z,s=e.elements;return this.x=s[0]*t+s[4]*n+s[8]*i,this.y=s[1]*t+s[5]*n+s[9]*i,this.z=s[2]*t+s[6]*n+s[10]*i,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=ke(this.x,e.x,t.x),this.y=ke(this.y,e.y,t.y),this.z=ke(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=ke(this.x,e,t),this.y=ke(this.y,e,t),this.z=ke(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ke(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let{x:n,y:i,z:s}=e,{x:r,y:a,z:o}=t;return this.x=i*o-s*a,this.y=s*r-n*o,this.z=n*a-i*r,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return Vr.copy(this).projectOnVector(e),this.sub(Vr)}reflect(e){return this.sub(Vr.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(ke(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,i=this.z-e.z;return t*t+n*n+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let i=Math.sin(t)*e;return this.x=i*Math.sin(n),this.y=Math.cos(t)*e,this.z=i*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),i=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=i,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}var Vr=new D,Kl=new Ht;class Ne{static{this.prototype.isMatrix3=!0}constructor(e,t,n,i,s,r,a,o,l){if(this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0)this.set(e,t,n,i,s,r,a,o,l)}set(e,t,n,i,s,r,a,o,l){let c=this.elements;return c[0]=e,c[1]=i,c[2]=a,c[3]=t,c[4]=s,c[5]=o,c[6]=n,c[7]=r,c[8]=l,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,s=this.elements,r=n[0],a=n[3],o=n[6],l=n[1],c=n[4],h=n[7],u=n[2],d=n[5],m=n[8],v=i[0],S=i[3],p=i[6],g=i[1],w=i[4],A=i[7],M=i[2],T=i[5],E=i[8];return s[0]=r*v+a*g+o*M,s[3]=r*S+a*w+o*T,s[6]=r*p+a*A+o*E,s[1]=l*v+c*g+h*M,s[4]=l*S+c*w+h*T,s[7]=l*p+c*A+h*E,s[2]=u*v+d*g+m*M,s[5]=u*S+d*w+m*T,s[8]=u*p+d*A+m*E,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],i=e[2],s=e[3],r=e[4],a=e[5],o=e[6],l=e[7],c=e[8];return t*r*c-t*a*l-n*s*c+n*a*o+i*s*l-i*r*o}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],s=e[3],r=e[4],a=e[5],o=e[6],l=e[7],c=e[8],h=c*r-a*l,u=a*o-c*s,d=l*s-r*o,m=t*h+n*u+i*d;if(m===0)return this.set(0,0,0,0,0,0,0,0,0);let v=1/m;return e[0]=h*v,e[1]=(i*l-c*n)*v,e[2]=(a*n-i*r)*v,e[3]=u*v,e[4]=(c*t-i*o)*v,e[5]=(i*s-a*t)*v,e[6]=d*v,e[7]=(n*o-l*t)*v,e[8]=(r*t-n*s)*v,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,i,s,r,a){let o=Math.cos(s),l=Math.sin(s);return this.set(n*o,n*l,-n*(o*r+l*a)+r+e,-i*l,i*o,-i*(-l*r+o*a)+a+t,0,0,1),this}scale(e,t){return Qt("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Wr.makeScale(e,t)),this}rotate(e){return Qt("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Wr.makeRotation(-e)),this}translate(e,t){return Qt("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Wr.makeTranslation(e,t)),this}makeTranslation(e,t){if(e.isVector2)this.set(1,0,e.x,0,1,e.y,0,0,1);else this.set(1,0,e,0,1,t,0,0,1);return this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<9;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}}var Wr=new Ne,jl=new Ne().set(0.4123908,0.3575843,0.1804808,0.212639,0.7151687,0.0721923,0.0193308,0.1191948,0.9505322),Ql=new Ne().set(3.2409699,-1.5373832,-0.4986108,-0.9692436,1.8759675,0.0415551,0.0556301,-0.203977,1.0569715);function nd(){let e={enabled:!0,workingColorSpace:"srgb-linear",spaces:{},convert:function(s,r,a){if(this.enabled===!1||r===a||!r||!a)return s;if(this.spaces[r].transfer==="srgb")s.r=In(s.r),s.g=In(s.g),s.b=In(s.b);if(this.spaces[r].primaries!==this.spaces[a].primaries)s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ);if(this.spaces[a].transfer==="srgb")s.r=Oi(s.r),s.g=Oi(s.g),s.b=Oi(s.b);return s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){if(s==="")return"linear";return this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},t=[0.64,0.33,0.3,0.6,0.15,0.06],n=[0.2126,0.7152,0.0722],i=[0.3127,0.329];return e.define({["srgb-linear"]:{primaries:t,whitePoint:i,transfer:"linear",toXYZ:jl,fromXYZ:Ql,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:"srgb"},outputColorSpaceConfig:{drawingBufferColorSpace:"srgb"}},["srgb"]:{primaries:t,whitePoint:i,transfer:"srgb",toXYZ:jl,fromXYZ:Ql,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:"srgb"}}}),e}var $e=nd();function In(e){return e<0.04045?e*0.0773993808:Math.pow(e*0.9478672986+0.0521327014,2.4)}function Oi(e){return e<0.0031308?e*12.92:1.055*Math.pow(e,0.41666)-0.055}var Mi;class vo{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src))return e.src;if(typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{if(Mi===void 0)Mi=Bi("canvas");Mi.width=e.width,Mi.height=e.height;let i=Mi.getContext("2d");if(e instanceof ImageData)i.putImageData(e,0,0);else i.drawImage(e,0,0,e.width,e.height);n=Mi}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=Bi("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let i=n.getImageData(0,0,e.width,e.height),s=i.data;for(let r=0;r<s.length;r++)s[r]=In(s[r]/255)*255;return n.putImageData(i,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)if(t instanceof Uint8Array||t instanceof Uint8ClampedArray)t[n]=Math.floor(In(t[n]/255)*255);else t[n]=In(t[n]);return{data:t,width:e.width,height:e.height}}else return Le("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}}var id=0;class fs{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:id++}),this.uuid=Xi(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;if(typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement)e.set(t.videoWidth,t.videoHeight,0);else if(typeof VideoFrame<"u"&&t instanceof VideoFrame)e.set(t.displayWidth,t.displayHeight,0);else if(t!==null)e.set(t.width||0,t.height||0,t.depth||0);else e.set(0,0,0);return e}set needsUpdate(e){if(e===!0)this.version++}toJSON(e){let t=e===void 0||typeof e==="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},i=this.data;if(i!==null){let s;if(Array.isArray(i)){s=[];for(let r=0,a=i.length;r<a;r++)if(i[r].isDataTexture)s.push(Xr(i[r].image));else s.push(Xr(i[r]))}else s=Xr(i);n.url=s}if(!t)e.images[this.uuid]=n;return n}}function Xr(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap)return vo.getDataURL(e);else if(e.data)return{data:Array.from(e.data),width:e.width,height:e.height,type:e.data.constructor.name};else return Le("Texture: Unable to serialize Texture."),{}}var sd=0,qr=new D;class Mt extends Sn{constructor(e=Mt.DEFAULT_IMAGE,t=Mt.DEFAULT_MAPPING,n=1001,i=1001,s=1006,r=1008,a=1023,o=1009,l=Mt.DEFAULT_ANISOTROPY,c=""){super();this.isTexture=!0,Object.defineProperty(this,"id",{value:sd++}),this.uuid=Xi(),this.name="",this.source=new fs(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=i,this.magFilter=s,this.minFilter=r,this.anisotropy=l,this.format=a,this.internalFormat=null,this.type=o,this.offset=new Ae(0,0),this.repeat=new Ae(1,1),this.center=new Ae(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ne,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=c,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=e&&e.depth&&e.depth>1?!0:!1,this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(qr).x}get height(){return this.source.getSize(qr).y}get depth(){return this.source.getSize(qr).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.mipmapsAutoUpdate=e.mipmapsAutoUpdate,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isPMREMTexture=e.isPMREMTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){Le(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let i=this[t];if(i===void 0){Le(`Texture.setValues(): property '${t}' does not exist.`);continue}if(i&&n&&(i.isVector2&&n.isVector2))i.copy(n);else if(i&&n&&(i.isVector3&&n.isVector3))i.copy(n);else if(i&&n&&(i.isMatrix3&&n.isMatrix3))i.copy(n);else this[t]=n}}toJSON(e){let t=e===void 0||typeof e==="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};if(Object.keys(this.userData).length>0)n.userData=this.userData;if(!t)e.textures[this.uuid]=n;return n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==300)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case 1000:e.x=e.x-Math.floor(e.x);break;case 1001:e.x=e.x<0?0:1;break;case 1002:if(Math.abs(Math.floor(e.x)%2)===1)e.x=Math.ceil(e.x)-e.x;else e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case 1000:e.y=e.y-Math.floor(e.y);break;case 1001:e.y=e.y<0?0:1;break;case 1002:if(Math.abs(Math.floor(e.y)%2)===1)e.y=Math.ceil(e.y)-e.y;else e.y=e.y-Math.floor(e.y);break}if(this.flipY)e.y=1-e.y;return e}set needsUpdate(e){if(e===!0)this.version++,this.source.needsUpdate=!0}set needsPMREMUpdate(e){if(e===!0)this.pmremVersion++}}Mt.DEFAULT_IMAGE=null;Mt.DEFAULT_MAPPING=300;Mt.DEFAULT_ANISOTROPY=1;class it{static{this.prototype.isVector4=!0}constructor(e=0,t=0,n=0,i=1){this.x=e,this.y=t,this.z=n,this.w=i}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,i){return this.x=e,this.y=t,this.z=n,this.w=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,s=this.w,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*i+r[12]*s,this.y=r[1]*t+r[5]*n+r[9]*i+r[13]*s,this.z=r[2]*t+r[6]*n+r[10]*i+r[14]*s,this.w=r[3]*t+r[7]*n+r[11]*i+r[15]*s,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){let t=ke(e.w,-1,1);this.w=2*Math.acos(t);let n=Math.sqrt(1-t*t);if(n<0.0001)this.x=1,this.y=0,this.z=0;else this.x=e.x/n,this.y=e.y/n,this.z=e.z/n;return this}setAxisAngleFromRotationMatrix(e){let t,n,i,s,r=0.01,a=0.1,o=e.elements,l=o[0],c=o[4],h=o[8],u=o[1],d=o[5],m=o[9],v=o[2],S=o[6],p=o[10];if(Math.abs(c-u)<0.01&&Math.abs(h-v)<0.01&&Math.abs(m-S)<0.01){if(Math.abs(c+u)<0.1&&Math.abs(h+v)<0.1&&Math.abs(m+S)<0.1&&Math.abs(l+d+p-3)<0.1)return this.set(1,0,0,0),this;t=Math.PI;let w=(l+1)/2,A=(d+1)/2,M=(p+1)/2,T=(c+u)/4,E=(h+v)/4,f=(m+S)/4;if(w>A&&w>M)if(w<0.01)n=0,i=0.707106781,s=0.707106781;else n=Math.sqrt(w),i=T/n,s=E/n;else if(A>M)if(A<0.01)n=0.707106781,i=0,s=0.707106781;else i=Math.sqrt(A),n=T/i,s=f/i;else if(M<0.01)n=0.707106781,i=0.707106781,s=0;else s=Math.sqrt(M),n=E/s,i=f/s;return this.set(n,i,s,t),this}let g=Math.sqrt((S-m)*(S-m)+(h-v)*(h-v)+(u-c)*(u-c));if(Math.abs(g)<0.001)g=1;return this.x=(S-m)/g,this.y=(h-v)/g,this.z=(u-c)/g,this.w=Math.acos((l+d+p-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=ke(this.x,e.x,t.x),this.y=ke(this.y,e.y,t.y),this.z=ke(this.z,e.z,t.z),this.w=ke(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=ke(this.x,e,t),this.y=ke(this.y,e,t),this.z=ke(this.z,e,t),this.w=ke(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(ke(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class yo extends Sn{constructor(e=1,t=1,n={}){super();n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:1006,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new it(0,0,e,t),this.scissorTest=!1,this.viewport=new it(0,0,e,t),this.textures=[];let i=n.count;for(let s=0;s<i;s++)this.textures[s]=new Mt({width:e,height:t,depth:n.depth}),this.textures[s].isRenderTargetTexture=!0,this.textures[s].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:1006,generateMipmaps:!1,flipY:!1,internalFormat:null};if(e.mapping!==void 0)t.mapping=e.mapping;if(e.wrapS!==void 0)t.wrapS=e.wrapS;if(e.wrapT!==void 0)t.wrapT=e.wrapT;if(e.wrapR!==void 0)t.wrapR=e.wrapR;if(e.magFilter!==void 0)t.magFilter=e.magFilter;if(e.minFilter!==void 0)t.minFilter=e.minFilter;if(e.format!==void 0)t.format=e.format;if(e.type!==void 0)t.type=e.type;if(e.anisotropy!==void 0)t.anisotropy=e.anisotropy;if(e.colorSpace!==void 0)t.colorSpace=e.colorSpace;if(e.flipY!==void 0)t.flipY=e.flipY;if(e.generateMipmaps!==void 0)t.generateMipmaps=e.generateMipmaps;if(e.mipmapsAutoUpdate!==void 0)t.mipmapsAutoUpdate=e.mipmapsAutoUpdate;if(e.internalFormat!==void 0)t.internalFormat=e.internalFormat;for(let n=0;n<this.textures.length;n++)this.textures[n].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){if(this._depthTexture!==null&&this._depthTexture.renderTarget===this)this._depthTexture.renderTarget=null;if(e!==null&&e.renderTarget===null)e.renderTarget=this;this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let s=0,r=this.textures.length;s<r;s++){let a=this.textures[s],o=a.images?a.images[0]:a.image;if(o.width=e,o.height=t,o.depth=n,a.isData3DTexture!==!0)a.isArrayTexture=o.depth>1}let i=this._depthTexture;if(this.textures.length===0&&i!==null&&i.renderTarget===this)i.image.width=e,i.image.height=t,i.image.depth=n;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let i=Object.assign({},e.textures[t].image);this.textures[t].source=new fs(i)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;else this.depthTexture=null;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}}class tn extends yo{constructor(e=1,t=1,n={}){super(e,t,n);this.isWebGLRenderTarget=!0}}class pr extends Mt{constructor(e=null,t=1,n=1,i=1){super(null);this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=1003,this.minFilter=1003,this.wrapR=1001,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}}class bo extends Mt{constructor(e=null,t=1,n=1,i=1){super(null);this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=1003,this.minFilter=1003,this.wrapR=1001,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}}class ct{static{this.prototype.isMatrix4=!0}constructor(e,t,n,i,s,r,a,o,l,c,h,u,d,m,v,S){if(this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0)this.set(e,t,n,i,s,r,a,o,l,c,h,u,d,m,v,S)}set(e,t,n,i,s,r,a,o,l,c,h,u,d,m,v,S){let p=this.elements;return p[0]=e,p[4]=t,p[8]=n,p[12]=i,p[1]=s,p[5]=r,p[9]=a,p[13]=o,p[2]=l,p[6]=c,p[10]=h,p[14]=u,p[3]=d,p[7]=m,p[11]=v,p[15]=S,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new ct().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){if(this.determinantAffine()===0)return e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this;return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,i=1/wi.setFromMatrixColumn(e,0).length(),s=1/wi.setFromMatrixColumn(e,1).length(),r=1/wi.setFromMatrixColumn(e,2).length();return t[0]=n[0]*i,t[1]=n[1]*i,t[2]=n[2]*i,t[3]=0,t[4]=n[4]*s,t[5]=n[5]*s,t[6]=n[6]*s,t[7]=0,t[8]=n[8]*r,t[9]=n[9]*r,t[10]=n[10]*r,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,{x:n,y:i,z:s}=e,r=Math.cos(n),a=Math.sin(n),o=Math.cos(i),l=Math.sin(i),c=Math.cos(s),h=Math.sin(s);if(e.order==="XYZ"){let u=r*c,d=r*h,m=a*c,v=a*h;t[0]=o*c,t[4]=-o*h,t[8]=l,t[1]=d+m*l,t[5]=u-v*l,t[9]=-a*o,t[2]=v-u*l,t[6]=m+d*l,t[10]=r*o}else if(e.order==="YXZ"){let u=o*c,d=o*h,m=l*c,v=l*h;t[0]=u+v*a,t[4]=m*a-d,t[8]=r*l,t[1]=r*h,t[5]=r*c,t[9]=-a,t[2]=d*a-m,t[6]=v+u*a,t[10]=r*o}else if(e.order==="ZXY"){let u=o*c,d=o*h,m=l*c,v=l*h;t[0]=u-v*a,t[4]=-r*h,t[8]=m+d*a,t[1]=d+m*a,t[5]=r*c,t[9]=v-u*a,t[2]=-r*l,t[6]=a,t[10]=r*o}else if(e.order==="ZYX"){let u=r*c,d=r*h,m=a*c,v=a*h;t[0]=o*c,t[4]=m*l-d,t[8]=u*l+v,t[1]=o*h,t[5]=v*l+u,t[9]=d*l-m,t[2]=-l,t[6]=a*o,t[10]=r*o}else if(e.order==="YZX"){let u=r*o,d=r*l,m=a*o,v=a*l;t[0]=o*c,t[4]=v-u*h,t[8]=m*h+d,t[1]=h,t[5]=r*c,t[9]=-a*c,t[2]=-l*c,t[6]=d*h+m,t[10]=u-v*h}else if(e.order==="XZY"){let u=r*o,d=r*l,m=a*o,v=a*l;t[0]=o*c,t[4]=-h,t[8]=l*c,t[1]=u*h+v,t[5]=r*c,t[9]=d*h-m,t[2]=m*h-d,t[6]=a*c,t[10]=v*h+u}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(rd,e,ad)}lookAt(e,t,n){let i=this.elements;if(Xt.subVectors(e,t),Xt.lengthSq()===0)Xt.z=1;if(Xt.normalize(),Bn.crossVectors(n,Xt),Bn.lengthSq()===0){if(Math.abs(n.z)===1)Xt.x+=0.0001;else Xt.z+=0.0001;Xt.normalize(),Bn.crossVectors(n,Xt)}return Bn.normalize(),Is.crossVectors(Xt,Bn),i[0]=Bn.x,i[4]=Is.x,i[8]=Xt.x,i[1]=Bn.y,i[5]=Is.y,i[9]=Xt.y,i[2]=Bn.z,i[6]=Is.z,i[10]=Xt.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,s=this.elements,r=n[0],a=n[4],o=n[8],l=n[12],c=n[1],h=n[5],u=n[9],d=n[13],m=n[2],v=n[6],S=n[10],p=n[14],g=n[3],w=n[7],A=n[11],M=n[15],T=i[0],E=i[4],f=i[8],y=i[12],C=i[1],F=i[5],L=i[9],H=i[13],N=i[2],U=i[6],q=i[10],Q=i[14],k=i[3],te=i[7],X=i[11],j=i[15];return s[0]=r*T+a*C+o*N+l*k,s[4]=r*E+a*F+o*U+l*te,s[8]=r*f+a*L+o*q+l*X,s[12]=r*y+a*H+o*Q+l*j,s[1]=c*T+h*C+u*N+d*k,s[5]=c*E+h*F+u*U+d*te,s[9]=c*f+h*L+u*q+d*X,s[13]=c*y+h*H+u*Q+d*j,s[2]=m*T+v*C+S*N+p*k,s[6]=m*E+v*F+S*U+p*te,s[10]=m*f+v*L+S*q+p*X,s[14]=m*y+v*H+S*Q+p*j,s[3]=g*T+w*C+A*N+M*k,s[7]=g*E+w*F+A*U+M*te,s[11]=g*f+w*L+A*q+M*X,s[15]=g*y+w*H+A*Q+M*j,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],i=e[8],s=e[12],r=e[1],a=e[5],o=e[9],l=e[13],c=e[2],h=e[6],u=e[10],d=e[14],m=e[3],v=e[7],S=e[11],p=e[15],g=o*d-l*u,w=a*d-l*h,A=a*u-o*h,M=r*d-l*c,T=r*u-o*c,E=r*h-a*c;return t*(v*g-S*w+p*A)-n*(m*g-S*M+p*T)+i*(m*w-v*M+p*E)-s*(m*A-v*T+S*E)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],i=e[8],s=e[1],r=e[5],a=e[9],o=e[2],l=e[6],c=e[10];return t*(r*c-a*l)-n*(s*c-a*o)+i*(s*l-r*o)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let i=this.elements;if(e.isVector3)i[12]=e.x,i[13]=e.y,i[14]=e.z;else i[12]=e,i[13]=t,i[14]=n;return this}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],s=e[3],r=e[4],a=e[5],o=e[6],l=e[7],c=e[8],h=e[9],u=e[10],d=e[11],m=e[12],v=e[13],S=e[14],p=e[15],g=t*a-n*r,w=t*o-i*r,A=t*l-s*r,M=n*o-i*a,T=n*l-s*a,E=i*l-s*o,f=c*v-h*m,y=c*S-u*m,C=c*p-d*m,F=h*S-u*v,L=h*p-d*v,H=u*p-d*S,N=g*H-w*L+A*F+M*C-T*y+E*f;if(N===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let U=1/N;return e[0]=(a*H-o*L+l*F)*U,e[1]=(i*L-n*H-s*F)*U,e[2]=(v*E-S*T+p*M)*U,e[3]=(u*T-h*E-d*M)*U,e[4]=(o*C-r*H-l*y)*U,e[5]=(t*H-i*C+s*y)*U,e[6]=(S*A-m*E-p*w)*U,e[7]=(c*E-u*A+d*w)*U,e[8]=(r*L-a*C+l*f)*U,e[9]=(n*C-t*L-s*f)*U,e[10]=(m*T-v*A+p*g)*U,e[11]=(h*A-c*T-d*g)*U,e[12]=(a*y-r*F-o*f)*U,e[13]=(t*F-n*y+i*f)*U,e[14]=(v*w-m*M-S*g)*U,e[15]=(c*M-h*w+u*g)*U,this}scale(e){let t=this.elements,{x:n,y:i,z:s}=e;return t[0]*=n,t[4]*=i,t[8]*=s,t[1]*=n,t[5]*=i,t[9]*=s,t[2]*=n,t[6]*=i,t[10]*=s,t[3]*=n,t[7]*=i,t[11]*=s,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],i=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,i))}makeTranslation(e,t,n){if(e.isVector3)this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1);else this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1);return this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),i=Math.sin(t),s=1-n,{x:r,y:a,z:o}=e,l=s*r,c=s*a;return this.set(l*r+n,l*a-i*o,l*o+i*a,0,l*a+i*o,c*a+n,c*o-i*r,0,l*o-i*a,c*o+i*r,s*o*o+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,i,s,r){return this.set(1,n,s,0,e,1,r,0,t,i,1,0,0,0,0,1),this}compose(e,t,n){let i=this.elements,{_x:s,_y:r,_z:a,_w:o}=t,l=s+s,c=r+r,h=a+a,u=s*l,d=s*c,m=s*h,v=r*c,S=r*h,p=a*h,g=o*l,w=o*c,A=o*h,{x:M,y:T,z:E}=n;return i[0]=(1-(v+p))*M,i[1]=(d+A)*M,i[2]=(m-w)*M,i[3]=0,i[4]=(d-A)*T,i[5]=(1-(u+p))*T,i[6]=(S+g)*T,i[7]=0,i[8]=(m+w)*E,i[9]=(S-g)*E,i[10]=(1-(u+v))*E,i[11]=0,i[12]=e.x,i[13]=e.y,i[14]=e.z,i[15]=1,this}decompose(e,t,n){let i=this.elements;e.x=i[12],e.y=i[13],e.z=i[14];let s=this.determinantAffine();if(s===0)return n.set(1,1,1),t.identity(),this;let r=wi.set(i[0],i[1],i[2]).length(),a=wi.set(i[4],i[5],i[6]).length(),o=wi.set(i[8],i[9],i[10]).length();if(s<0)r=-r;ln.copy(this);let l=1/r,c=1/a,h=1/o;return ln.elements[0]*=l,ln.elements[1]*=l,ln.elements[2]*=l,ln.elements[4]*=c,ln.elements[5]*=c,ln.elements[6]*=c,ln.elements[8]*=h,ln.elements[9]*=h,ln.elements[10]*=h,t.setFromRotationMatrix(ln),n.x=r,n.y=a,n.z=o,this}makePerspective(e,t,n,i,s,r,a=2000,o=!1){let l=this.elements,c=2*s/(t-e),h=2*s/(n-i),u=(t+e)/(t-e),d=(n+i)/(n-i),m,v;if(o)m=s/(r-s),v=r*s/(r-s);else if(a===2000)m=-(r+s)/(r-s),v=-2*r*s/(r-s);else if(a===2001)m=-r/(r-s),v=-r*s/(r-s);else throw Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return l[0]=c,l[4]=0,l[8]=u,l[12]=0,l[1]=0,l[5]=h,l[9]=d,l[13]=0,l[2]=0,l[6]=0,l[10]=m,l[14]=v,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(e,t,n,i,s,r,a=2000,o=!1){let l=this.elements,c=2/(t-e),h=2/(n-i),u=-(t+e)/(t-e),d=-(n+i)/(n-i),m,v;if(o)m=1/(r-s),v=r/(r-s);else if(a===2000)m=-2/(r-s),v=-(r+s)/(r-s);else if(a===2001)m=-1/(r-s),v=-s/(r-s);else throw Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return l[0]=c,l[4]=0,l[8]=0,l[12]=u,l[1]=0,l[5]=h,l[9]=0,l[13]=d,l[2]=0,l[6]=0,l[10]=m,l[14]=v,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<16;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}}var wi=new D,ln=new ct,rd=new D(0,0,0),ad=new D(1,1,1),Bn=new D,Is=new D,Xt=new D,ec=new ct,tc=new Ht;class Dn{constructor(e=0,t=0,n=0,i=Dn.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,i=this._order){return this._x=e,this._y=t,this._z=n,this._order=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let i=e.elements,s=i[0],r=i[4],a=i[8],o=i[1],l=i[5],c=i[9],h=i[2],u=i[6],d=i[10];switch(t){case"XYZ":if(this._y=Math.asin(ke(a,-1,1)),Math.abs(a)<0.9999999)this._x=Math.atan2(-c,d),this._z=Math.atan2(-r,s);else this._x=Math.atan2(u,l),this._z=0;break;case"YXZ":if(this._x=Math.asin(-ke(c,-1,1)),Math.abs(c)<0.9999999)this._y=Math.atan2(a,d),this._z=Math.atan2(o,l);else this._y=Math.atan2(-h,s),this._z=0;break;case"ZXY":if(this._x=Math.asin(ke(u,-1,1)),Math.abs(u)<0.9999999)this._y=Math.atan2(-h,d),this._z=Math.atan2(-r,l);else this._y=0,this._z=Math.atan2(o,s);break;case"ZYX":if(this._y=Math.asin(-ke(h,-1,1)),Math.abs(h)<0.9999999)this._x=Math.atan2(u,d),this._z=Math.atan2(o,s);else this._x=0,this._z=Math.atan2(-r,l);break;case"YZX":if(this._z=Math.asin(ke(o,-1,1)),Math.abs(o)<0.9999999)this._x=Math.atan2(-c,l),this._y=Math.atan2(-h,s);else this._x=0,this._y=Math.atan2(a,d);break;case"XZY":if(this._z=Math.asin(-ke(r,-1,1)),Math.abs(r)<0.9999999)this._x=Math.atan2(u,l),this._y=Math.atan2(a,s);else this._x=Math.atan2(-c,d),this._y=0;break;default:Le("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}if(this._order=t,n===!0)this._onChangeCallback();return this}setFromQuaternion(e,t,n){return ec.makeRotationFromQuaternion(e),this.setFromRotationMatrix(ec,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return tc.setFromEuler(this),this.setFromQuaternion(tc,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){if(this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0)this._order=e[3];return this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}Dn.DEFAULT_ORDER="XYZ";class mr{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}}var od=0,nc=new D,Ei=new Ht,Tn=new ct,Ds=new D,ns=new D,ld=new D,cd=new Ht,ic=new D(1,0,0),sc=new D(0,1,0),rc=new D(0,0,1),ac={type:"added"},hd={type:"removed"},Ti={type:"childadded",child:null},Yr={type:"childremoved",child:null},$r=!0,Zr=!0;class Yt extends Sn{constructor(){super();this.isObject3D=!0,Object.defineProperty(this,"id",{value:od++}),this.uuid=Xi(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=Yt.DEFAULT_UP.clone();let e=new D,t=new Dn,n=new Ht,i=new D(1,1,1);function s(){n.setFromEuler(t,!1)}function r(){t.setFromQuaternion(n,void 0,!1)}t._onChange(s),n._onChange(r),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new ct},normalMatrix:{value:new Ne}}),this.matrix=new ct,this.matrixWorld=new ct,this.matrixAutoUpdate=$r,this.matrixWorldAutoUpdate=Zr,this.matrixWorldNeedsUpdate=!1,this.layers=new mr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null)this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Ei.setFromAxisAngle(e,t),this.quaternion.multiply(Ei),this}rotateOnWorldAxis(e,t){return Ei.setFromAxisAngle(e,t),this.quaternion.premultiply(Ei),this}rotateX(e){return this.rotateOnAxis(ic,e)}rotateY(e){return this.rotateOnAxis(sc,e)}rotateZ(e){return this.rotateOnAxis(rc,e)}translateOnAxis(e,t){return nc.copy(e).applyQuaternion(this.quaternion),this.position.add(nc.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(ic,e)}translateY(e){return this.translateOnAxis(sc,e)}translateZ(e){return this.translateOnAxis(rc,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(Tn.copy(this.matrixWorld).invert())}lookAt(e,t,n){if(e.isVector3)Ds.copy(e);else Ds.set(e,t,n);let i=this.parent;if(this.updateWorldMatrix(!0,!1),ns.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight)Tn.lookAt(ns,Ds,this.up);else Tn.lookAt(Ds,ns,this.up);if(this.quaternion.setFromRotationMatrix(Tn),i)Tn.extractRotation(i.matrixWorld),Ei.setFromRotationMatrix(Tn),this.quaternion.premultiply(Ei.invert())}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}if(e===this)return Pe("Object3D.add: object can't be added as a child of itself.",e),this;if(e&&e.isObject3D)e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(ac),Ti.child=e,this.dispatchEvent(Ti),Ti.child=null;else Pe("Object3D.add: object not an instance of THREE.Object3D.",e);return this}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);if(t!==-1)e.parent=null,this.children.splice(t,1),e.dispatchEvent(hd),Yr.child=e,this.dispatchEvent(Yr),Yr.child=null;return this}removeFromParent(){let e=this.parent;if(e!==null)e.remove(this);return this}clear(){return this.remove(...this.children)}attach(e){if(this.updateWorldMatrix(!0,!1),Tn.copy(this.matrixWorld).invert(),e.parent!==null)e.parent.updateWorldMatrix(!0,!1),Tn.multiply(e.parent.matrixWorld);return e.applyMatrix4(Tn),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(ac),Ti.child=e,this.dispatchEvent(Ti),Ti.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,i=this.children.length;n<i;n++){let r=this.children[n].getObjectByProperty(e,t);if(r!==void 0)return r}return}getObjectsByProperty(e,t,n=[]){if(this[e]===t)n.push(this);let i=this.children;for(let s=0,r=i.length;s<r;s++)i[s].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ns,e,ld),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ns,cd,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(e){e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;if(t!==null)e(t),t.traverseAncestors(e)}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let{x:t,y:n,z:i}=e,s=this.matrix.elements;s[12]+=t-s[0]*t-s[4]*n-s[8]*i,s[13]+=n-s[1]*t-s[5]*n-s[9]*i,s[14]+=i-s[2]*t-s[6]*n-s[10]*i}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrixWorldNeedsUpdate||e){if(this.matrixWorldAutoUpdate===!0)if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=!1,e=!0}let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let i=this.parent;if(e===!0&&i!==null){if(i.updateWorldMatrix(!0,!1)===!0)n=!0}if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrixWorldNeedsUpdate||n){if(this.matrixWorldAutoUpdate===!0)if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=!1,n=!0}if(t===!0){let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].updateWorldMatrix(!1,!0,n)}return n}toJSON(e){let t=e===void 0||typeof e==="string",n={};if(t)e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"};let i={};if(i.uuid=this.uuid,i.type=this.type,i.name=this.name,i.castShadow=this.castShadow,i.receiveShadow=this.receiveShadow,i.visible=this.visible,i.frustumCulled=this.frustumCulled,i.renderOrder=this.renderOrder,i.static=this.static,i.matrixAutoUpdate=this.matrixAutoUpdate,i.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0)i.userData=this.userData;if(i.layers=this.layers.mask,i.matrix=this.matrix.toArray(),i.up=this.up.toArray(),this.pivot!==null)i.pivot=this.pivot.toArray();if(this.morphTargetDictionary!==void 0)i.morphTargetDictionary=Object.assign({},this.morphTargetDictionary);if(this.morphTargetInfluences!==void 0)i.morphTargetInfluences=this.morphTargetInfluences.slice();if(this.isMesh)i.count=this.count;if(this.isInstancedMesh){if(i.type="InstancedMesh",i.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null)i.instanceColor=this.instanceColor.toJSON();if(this.morphTexture!==null)i.morphTexture=this.morphTexture.toJSON(e)}if(this.isBatchedMesh){if(i.type="BatchedMesh",i.perObjectFrustumCulled=this.perObjectFrustumCulled,i.sortObjects=this.sortObjects,i.drawRanges=this._drawRanges,i.reservedRanges=this._reservedRanges,i.geometryInfo=this._geometryInfo.map((a)=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),i.instanceInfo=this._instanceInfo.map((a)=>({...a})),i.availableInstanceIds=this._availableInstanceIds.slice(),i.availableGeometryIds=this._availableGeometryIds.slice(),i.nextIndexStart=this._nextIndexStart,i.nextVertexStart=this._nextVertexStart,i.geometryCount=this._geometryCount,i.maxInstanceCount=this._maxInstanceCount,i.maxVertexCount=this._maxVertexCount,i.maxIndexCount=this._maxIndexCount,i.geometryInitialized=this._geometryInitialized,i.matricesTexture=this._matricesTexture.toJSON(e),i.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null)i.colorsTexture=this._colorsTexture.toJSON(e);if(this.boundingSphere!==null)i.boundingSphere=this.boundingSphere.toJSON();if(this.boundingBox!==null)i.boundingBox=this.boundingBox.toJSON()}function s(a,o){if(a[o.uuid]===void 0)a[o.uuid]=o.toJSON(e);return o.uuid}if(this.isScene){if(this.background){if(this.background.isColor)i.background=this.background.toJSON();else if(this.background.isTexture)i.background=this.background.toJSON(e).uuid}if(this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0)i.environment=this.environment.toJSON(e).uuid}else if(this.isMesh||this.isLine||this.isPoints){i.geometry=s(e.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let o=a.shapes;if(Array.isArray(o))for(let l=0,c=o.length;l<c;l++){let h=o[l];s(e.shapes,h)}else s(e.shapes,o)}}if(this.isSkinnedMesh){if(i.bindMode=this.bindMode,i.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0)s(e.skeletons,this.skeleton),i.skeleton=this.skeleton.uuid}if(this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let o=0,l=this.material.length;o<l;o++)a.push(s(e.materials,this.material[o]));i.material=a}else i.material=s(e.materials,this.material);if(this.children.length>0){i.children=[];for(let a=0;a<this.children.length;a++)i.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){i.animations=[];for(let a=0;a<this.animations.length;a++){let o=this.animations[a];i.animations.push(s(e.animations,o))}}if(t){let a=r(e.geometries),o=r(e.materials),l=r(e.textures),c=r(e.images),h=r(e.shapes),u=r(e.skeletons),d=r(e.animations),m=r(e.nodes);if(a.length>0)n.geometries=a;if(o.length>0)n.materials=o;if(l.length>0)n.textures=l;if(c.length>0)n.images=c;if(h.length>0)n.shapes=h;if(u.length>0)n.skeletons=u;if(d.length>0)n.animations=d;if(m.length>0)n.nodes=m}return n.object=i,n;function r(a){let o=[];for(let l in a){let c=a[l];delete c.metadata,o.push(c)}return o}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let i=e.children[n];this.add(i.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return Qt('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),$r}static set DEFAULT_MATRIX_AUTO_UPDATE(e){Qt('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),$r=e}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return Qt('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Zr}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(e){Qt('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Zr=e}}Yt.DEFAULT_UP=new D(0,1,0);class dn extends Yt{constructor(){super();this.isGroup=!0,this.type="Group"}}var ud={type:"move"};class ps{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){if(this._hand===null)this._hand=new dn,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1};return this._hand}getTargetRaySpace(){if(this._targetRay===null)this._targetRay=new dn,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new D,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new D;return this._targetRay}getGripSpace(){if(this._grip===null)this._grip=new dn,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new D,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new D,this._grip.eventsEnabled=!1;return this._grip}dispatchEvent(e){if(this._targetRay!==null)this._targetRay.dispatchEvent(e);if(this._grip!==null)this._grip.dispatchEvent(e);if(this._hand!==null)this._hand.dispatchEvent(e);return this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){if(this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null)this._targetRay.visible=!1;if(this._grip!==null)this._grip.visible=!1;if(this._hand!==null)this._hand.visible=!1;return this}update(e,t,n){let i=null,s=null,r=null,a=this._targetRay,o=this._grip,l=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(l&&e.hand){r=!0;for(let v of e.hand.values()){let S=t.getJointPose(v,n),p=this._getHandJoint(l,v);if(S!==null)p.matrix.fromArray(S.transform.matrix),p.matrix.decompose(p.position,p.quaternion,p.scale),p.matrixWorldNeedsUpdate=!0,p.jointRadius=S.radius;p.visible=S!==null}let c=l.joints["index-finger-tip"],h=l.joints["thumb-tip"],u=c.position.distanceTo(h.position),d=0.02,m=0.005;if(l.inputState.pinching&&u>d+m)l.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this});else if(!l.inputState.pinching&&u<=d-m)l.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this})}else if(o!==null&&e.gripSpace){if(s=t.getPose(e.gripSpace,n),s!==null){if(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity)o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity);else o.hasLinearVelocity=!1;if(s.angularVelocity)o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity);else o.hasAngularVelocity=!1;if(o.eventsEnabled)o.dispatchEvent({type:"gripUpdated",data:e,target:this})}}if(a!==null){if(i=t.getPose(e.targetRaySpace,n),i===null&&s!==null)i=s;if(i!==null){if(a.matrix.fromArray(i.transform.matrix),a.matrix.decompose(a.position,a.quaternion,a.scale),a.matrixWorldNeedsUpdate=!0,i.linearVelocity)a.hasLinearVelocity=!0,a.linearVelocity.copy(i.linearVelocity);else a.hasLinearVelocity=!1;if(i.angularVelocity)a.hasAngularVelocity=!0,a.angularVelocity.copy(i.angularVelocity);else a.hasAngularVelocity=!1;this.dispatchEvent(ud)}}}if(a!==null)a.visible=i!==null;if(o!==null)o.visible=s!==null;if(l!==null)l.visible=r!==null;return this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new dn;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}}var wh={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},cn={h:0,s:0,l:0},Qn={h:0,s:0,l:0};function Jr(e,t,n){if(n<0)n+=1;if(n>1)n-=1;if(n<0.16666666666666666)return e+(t-e)*6*n;if(n<0.5)return t;if(n<0.6666666666666666)return e+(t-e)*6*(0.6666666666666666-n);return e}class Fe{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let i=e;if(i&&i.isColor)this.copy(i);else if(typeof i==="number")this.setHex(i);else if(typeof i==="string")this.setStyle(i)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t="srgb"){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,$e.colorSpaceToWorking(this,t),this}setRGB(e,t,n,i=$e.workingColorSpace){return this.r=e,this.g=t,this.b=n,$e.colorSpaceToWorking(this,i),this}setHSL(e,t,n,i=$e.workingColorSpace){if(e=go(e,1),t=ke(t,0,1),n=ke(n,0,1),t===0)this.r=this.g=this.b=n;else{let s=n<=0.5?n*(1+t):n+t-n*t,r=2*n-s;this.r=Jr(r,s,e+0.3333333333333333),this.g=Jr(r,s,e),this.b=Jr(r,s,e-0.3333333333333333)}return $e.colorSpaceToWorking(this,i),this}setStyle(e,t="srgb"){function n(s){if(s===void 0)return;if(parseFloat(s)<1)Le("Color: Alpha component of "+e+" will be ignored.")}let i;if(i=/^(\w+)\(([^\)]*)\)/.exec(e)){let s,r=i[1],a=i[2];switch(r){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,t);if(s=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(s[4]),this.setRGB(Math.min(100,parseFloat(s[1]))/100,Math.min(100,parseFloat(s[2]))/100,Math.min(100,parseFloat(s[3]))/100,t);break;case"hsl":case"hsla":if(s=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return n(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,t);break;default:Le("Color: Unknown color model "+e)}}else if(i=/^\#([A-Fa-f\d]+)$/.exec(e)){let s=i[1],r=s.length;if(r===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,t);else if(r===6)return this.setHex(parseInt(s,16),t);else Le("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t="srgb"){let n=wh[e.toLowerCase()];if(n!==void 0)this.setHex(n,t);else Le("Color: Unknown color "+e);return this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=In(e.r),this.g=In(e.g),this.b=In(e.b),this}copyLinearToSRGB(e){return this.r=Oi(e.r),this.g=Oi(e.g),this.b=Oi(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e="srgb"){return $e.workingToColorSpace(It.copy(this),e),Math.round(ke(It.r*255,0,255))*65536+Math.round(ke(It.g*255,0,255))*256+Math.round(ke(It.b*255,0,255))}getHexString(e="srgb"){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=$e.workingColorSpace){$e.workingToColorSpace(It.copy(this),t);let{r:n,g:i,b:s}=It,r=Math.max(n,i,s),a=Math.min(n,i,s),o,l,c=(a+r)/2;if(a===r)o=0,l=0;else{let h=r-a;switch(l=c<=0.5?h/(r+a):h/(2-r-a),r){case n:o=(i-s)/h+(i<s?6:0);break;case i:o=(s-n)/h+2;break;case s:o=(n-i)/h+4;break}o/=6}return e.h=o,e.s=l,e.l=c,e}getRGB(e,t=$e.workingColorSpace){return $e.workingToColorSpace(It.copy(this),t),e.r=It.r,e.g=It.g,e.b=It.b,e}getStyle(e="srgb"){$e.workingToColorSpace(It.copy(this),e);let{r:t,g:n,b:i}=It;if(e!=="srgb")return`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${i.toFixed(3)})`;return`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(i*255)})`}offsetHSL(e,t,n){return this.getHSL(cn),this.setHSL(cn.h+e,cn.s+t,cn.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){if(this.getHSL(cn),e.getHSL(Qn),cn.s===0)cn.h=Qn.h;if(Qn.s===0)Qn.h=cn.h;let n=os(cn.h,Qn.h,t),i=os(cn.s,Qn.s,t),s=os(cn.l,Qn.l,t);return this.setHSL(n,i,s),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,i=this.b,s=e.elements;return this.r=s[0]*t+s[3]*n+s[6]*i,this.g=s[1]*t+s[4]*n+s[7]*i,this.b=s[2]*t+s[5]*n+s[8]*i,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}var It=new Fe;Fe.NAMES=wh;class gr extends Yt{constructor(){super();if(this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Dn,this.environmentIntensity=1,this.environmentRotation=new Dn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),this.background=e.background!==null?e.background.clone():null,this.environment=e.environment!==null?e.environment.clone():null,this.fog=e.fog!==null?e.fog.clone():null,this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),this.overrideMaterial=e.overrideMaterial!==null?e.overrideMaterial.clone():null,this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);if(this.fog!==null)t.object.fog=this.fog.toJSON();return t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}}var hn=new D,An=new D,Kr=new D,Rn=new D,Ai=new D,Ri=new D,oc=new D,jr=new D,Qr=new D,ea=new D,ta=new it,na=new it,ia=new it;class Ln{constructor(e=new D,t=new D,n=new D){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,i){i.subVectors(n,t),hn.subVectors(e,t),i.cross(hn);let s=i.lengthSq();if(s>0)return i.multiplyScalar(1/Math.sqrt(s));return i.set(0,0,0)}static getBarycoord(e,t,n,i,s){hn.subVectors(i,t),An.subVectors(n,t),Kr.subVectors(e,t);let r=hn.dot(hn),a=hn.dot(An),o=hn.dot(Kr),l=An.dot(An),c=An.dot(Kr),h=r*l-a*a;if(h===0)return s.set(0,0,0),null;let u=1/h,d=(l*o-a*c)*u,m=(r*c-a*o)*u;return s.set(1-d-m,m,d)}static containsPoint(e,t,n,i){if(this.getBarycoord(e,t,n,i,Rn)===null)return!1;return Rn.x>=0&&Rn.y>=0&&Rn.x+Rn.y<=1}static getInterpolation(e,t,n,i,s,r,a,o){if(this.getBarycoord(e,t,n,i,Rn)===null){if(o.x=0,o.y=0,"z"in o)o.z=0;if("w"in o)o.w=0;return null}return o.setScalar(0),o.addScaledVector(s,Rn.x),o.addScaledVector(r,Rn.y),o.addScaledVector(a,Rn.z),o}static getInterpolatedAttribute(e,t,n,i,s,r){return ta.setScalar(0),na.setScalar(0),ia.setScalar(0),ta.fromBufferAttribute(e,t),na.fromBufferAttribute(e,n),ia.fromBufferAttribute(e,i),r.setScalar(0),r.addScaledVector(ta,s.x),r.addScaledVector(na,s.y),r.addScaledVector(ia,s.z),r}static isFrontFacing(e,t,n,i){return hn.subVectors(n,t),An.subVectors(e,t),hn.cross(An).dot(i)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,i){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[i]),this}setFromAttributeAndIndices(e,t,n,i){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,i),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return hn.subVectors(this.c,this.b),An.subVectors(this.a,this.b),hn.cross(An).length()*0.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(0.3333333333333333)}getNormal(e){return Ln.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return Ln.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,i,s){return Ln.getInterpolation(e,this.a,this.b,this.c,t,n,i,s)}containsPoint(e){return Ln.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return Ln.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,i=this.b,s=this.c,r,a;Ai.subVectors(i,n),Ri.subVectors(s,n),jr.subVectors(e,n);let o=Ai.dot(jr),l=Ri.dot(jr);if(o<=0&&l<=0)return t.copy(n);Qr.subVectors(e,i);let c=Ai.dot(Qr),h=Ri.dot(Qr);if(c>=0&&h<=c)return t.copy(i);let u=o*h-c*l;if(u<=0&&o>=0&&c<=0&&o-c>0)return r=o/(o-c),t.copy(n).addScaledVector(Ai,r);ea.subVectors(e,s);let d=Ai.dot(ea),m=Ri.dot(ea);if(m>=0&&d<=m)return t.copy(s);let v=d*l-o*m;if(v<=0&&l>=0&&m<=0)return a=l/(l-m),t.copy(n).addScaledVector(Ri,a);let S=c*m-d*h;if(S<=0&&h-c>=0&&d-m>=0)return oc.subVectors(s,i),a=(h-c)/(h-c+(d-m)),t.copy(i).addScaledVector(oc,a);let p=1/(S+v+u);return r=v*p,a=u*p,t.copy(n).addScaledVector(Ai,r).addScaledVector(Ri,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}}class di{constructor(e=new D(1/0,1/0,1/0),t=new D(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(un.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(un.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=un.copy(t).multiplyScalar(0.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(0.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let s=n.getAttribute("position");if(t===!0&&s!==void 0&&e.isInstancedMesh!==!0&&e.isBatchedMesh!==!0)for(let r=0,a=s.count;r<a;r++){if(e.isMesh===!0)e.getVertexPosition(r,un);else un.fromBufferAttribute(s,r);un.applyMatrix4(e.matrixWorld),this.expandByPoint(un)}else{if(e.boundingBox!==void 0){if(e.boundingBox===null)e.computeBoundingBox();Ns.copy(e.boundingBox)}else{if(n.boundingBox===null)n.computeBoundingBox();Ns.copy(n.boundingBox)}Ns.applyMatrix4(e.matrixWorld),this.union(Ns)}}let i=e.children;for(let s=0,r=i.length;s<r;s++)this.expandByObject(i[s],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){if(e.isEmpty())return!1;return this.clampPoint(e.center,un),un.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;if(e.normal.x>0)t=e.normal.x*this.min.x,n=e.normal.x*this.max.x;else t=e.normal.x*this.max.x,n=e.normal.x*this.min.x;if(e.normal.y>0)t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y;else t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y;if(e.normal.z>0)t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z;else t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z;return t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;if(this.getCenter(is),Us.subVectors(this.max,is),Ci.subVectors(e.a,is),Pi.subVectors(e.b,is),Li.subVectors(e.c,is),!sa(dd,Ci,Pi,Li,Us))return!1;kn.subVectors(Pi,Ci),zn.subVectors(Li,Pi),ei.subVectors(Ci,Li);let t=[0,-kn.z,kn.y,0,-zn.z,zn.y,0,-ei.z,ei.y,kn.z,0,-kn.x,zn.z,0,-zn.x,ei.z,0,-ei.x,-kn.y,kn.x,0,-zn.y,zn.x,0,-ei.y,ei.x,0];if(!sa(t,Ci,Pi,Li,Us))return!1;return Fs.crossVectors(kn,zn),t=[Fs.x,Fs.y,Fs.z],sa(t,Ci,Pi,Li,Us)}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,un).distanceTo(e)}getBoundingSphere(e){if(this.isEmpty())e.makeEmpty();else this.getCenter(e.center),e.radius=this.getSize(un).length()*0.5;return e}intersect(e){if(this.min.max(e.min),this.max.min(e.max),this.isEmpty())this.makeEmpty();return this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){if(this.isEmpty())return this;return Cn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Cn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Cn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Cn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Cn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Cn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Cn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Cn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Cn),this}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}}var Cn=[new D,new D,new D,new D,new D,new D,new D,new D],un=new D,Ns=new di,Ci=new D,Pi=new D,Li=new D,kn=new D,zn=new D,ei=new D,is=new D,Us=new D,Fs=new D,ti=new D,dd=[1,0,0,0,1,0,0,0,1];function sa(e,t,n,i,s){for(let r=0,a=e.length-3;r<=a;r+=3){ti.fromArray(e,r);let o=s.x*Math.abs(ti.x)+s.y*Math.abs(ti.y)+s.z*Math.abs(ti.z),l=t.dot(ti),c=n.dot(ti),h=i.dot(ti);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var gt=new D,Os=new Ae,fd=0;class ft extends Sn{constructor(e,t,n=!1){super();if(Array.isArray(e))throw TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:fd++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=35044,this.updateRanges=[],this.gpuType=1015,this.version=0,this._normalizationScale=e!==void 0?_o(e):void 0}onUploadCallback(){}set needsUpdate(e){if(e===!0)this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this._normalizationScale=e._normalizationScale,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let i=0,s=this.itemSize;i<s;i++)this.array[e+i]=t.array[n+i];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)Os.fromBufferAttribute(this,t),Os.applyMatrix3(e),this.setXY(t,Os.x,Os.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)gt.fromBufferAttribute(this,t),gt.applyMatrix3(e),this.setXYZ(t,gt.x,gt.y,gt.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)gt.fromBufferAttribute(this,t),gt.applyMatrix4(e),this.setXYZ(t,gt.x,gt.y,gt.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)gt.fromBufferAttribute(this,t),gt.applyNormalMatrix(e),this.setXYZ(t,gt.x,gt.y,gt.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)gt.fromBufferAttribute(this,t),gt.transformDirection(e),this.setXYZ(t,gt.x,gt.y,gt.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];if(this.normalized)n=this._denormalize(n);return n}setComponent(e,t,n){if(this.normalized)n=this._normalize(n);return this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];if(this.normalized)t=this._denormalize(t);return t}setX(e,t){if(this.normalized)t=this._normalize(t);return this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];if(this.normalized)t=this._denormalize(t);return t}setY(e,t){if(this.normalized)t=this._normalize(t);return this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];if(this.normalized)t=this._denormalize(t);return t}setZ(e,t){if(this.normalized)t=this._normalize(t);return this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];if(this.normalized)t=this._denormalize(t);return t}setW(e,t){if(this.normalized)t=this._normalize(t);return this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){if(e*=this.itemSize,this.normalized)t=this._normalize(t),n=this._normalize(n);return this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,i){if(e*=this.itemSize,this.normalized)t=this._normalize(t),n=this._normalize(n),i=this._normalize(i);return this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this}setXYZW(e,t,n,i,s){if(e*=this.itemSize,this.normalized)t=this._normalize(t),n=this._normalize(n),i=this._normalize(i),s=this._normalize(s);return this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this.array[e+3]=s,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(e){let t=this._normalizationScale;return t!==void 0?Math.max(e/t,-1):Sh(e,this.array)}_normalize(e){let t=this._normalizationScale;return t!==void 0?Math.round(e*t):Mh(e,this.array)}}class _r extends ft{constructor(e,t,n){super(new Uint16Array(e),t,n)}}class xr extends ft{constructor(e,t,n){super(new Uint32Array(e),t,n)}}class Tt extends ft{constructor(e,t,n){super(new Float32Array(e),t,n)}}var pd=new di,ss=new D,ra=new D;class ms{constructor(e=new D,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;if(t!==void 0)n.copy(t);else pd.setFromPoints(e).getCenter(n);let i=0;for(let s=0,r=e.length;s<r;s++)i=Math.max(i,n.distanceToSquared(e[s]));return this.radius=Math.sqrt(i),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return this.radius>=0&&e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){if(this.isEmpty()||e.isEmpty())return!1;let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);if(t.copy(e),n>this.radius*this.radius)t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center);return t}getBoundingBox(e){if(this.isEmpty())return e.makeEmpty(),e;return e.set(this.center,this.center),e.expandByScalar(this.radius),e}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;ss.subVectors(e,this.center);let t=ss.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),i=(n-this.radius)*0.5;this.center.addScaledVector(ss,i/n),this.radius+=i}return this}union(e){if(e.isEmpty())return this;if(this.isEmpty())return this.copy(e),this;if(this.center.equals(e.center)===!0)this.radius=Math.max(this.radius,e.radius);else ra.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(ss.copy(e.center).add(ra)),this.expandByPoint(ss.copy(e.center).sub(ra));return this}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}}var md=0,Kt=new ct,aa=new Yt,Ii=new D,qt=new di,rs=new di,xn=new D,Bs=new D,ks=new D;class Gt extends Sn{constructor(){super();this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:md++}),this.uuid=Xi(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){if(Array.isArray(e))this.index=new((Bu(e))?xr:_r)(e,1);else this.index=e;return this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;if(t!==void 0)t.applyMatrix4(e),t.needsUpdate=!0;let n=this.attributes.normal;if(n!==void 0){let s=new Ne().getNormalMatrix(e);n.applyNormalMatrix(s),n.needsUpdate=!0}let i=this.attributes.tangent;if(i!==void 0)i.transformDirection(e),i.needsUpdate=!0;if(this.boundingBox!==null)this.computeBoundingBox();if(this.boundingSphere!==null)this.computeBoundingSphere();return this._transformed=!0,this}applyQuaternion(e){return Kt.makeRotationFromQuaternion(e),this.applyMatrix4(Kt),this}rotateX(e){return Kt.makeRotationX(e),this.applyMatrix4(Kt),this}rotateY(e){return Kt.makeRotationY(e),this.applyMatrix4(Kt),this}rotateZ(e){return Kt.makeRotationZ(e),this.applyMatrix4(Kt),this}translate(e,t,n){return Kt.makeTranslation(e,t,n),this.applyMatrix4(Kt),this}scale(e,t,n){return Kt.makeScale(e,t,n),this.applyMatrix4(Kt),this}lookAt(e){return aa.lookAt(e),aa.updateMatrix(),this.applyMatrix4(aa.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Ii).negate(),this.translate(Ii.x,Ii.y,Ii.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let i=0,s=e.length;i<s;i++){let r=e[i];n.push(r.x,r.y,r.z||0)}this.setAttribute("position",new Tt(n,3))}else{let n=Math.min(e.length,t.count);for(let i=0;i<n;i++){let s=e[i];t.setXYZ(i,s.x,s.y,s.z||0)}if(e.length>t.count)Le("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.");t.needsUpdate=!0}return this}computeBoundingBox(){if(this.boundingBox===null)this.boundingBox=new di;let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){Pe("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new D(-1/0,-1/0,-1/0),new D(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,i=t.length;n<i;n++){let s=t[n];if(qt.setFromBufferAttribute(s),this.morphTargetsRelative)Bs.addVectors(this.boundingBox.min,qt.min),ks.addVectors(this.boundingBox.max,qt.max),this.boundingBox.expandByPoint(Bs),this.boundingBox.expandByPoint(ks);else this.boundingBox.expandByPoint(qt.min),this.boundingBox.expandByPoint(qt.max)}}else this.boundingBox.makeEmpty();if(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))Pe('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){if(this.boundingSphere===null)this.boundingSphere=new ms;let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){Pe("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new D,1/0);return}if(e){let n=this.boundingSphere.center;if(qt.setFromBufferAttribute(e),t)for(let s=0,r=t.length;s<r;s++){let a=t[s];if(rs.setFromBufferAttribute(a),this.morphTargetsRelative)Bs.addVectors(qt.min,rs.min),ks.addVectors(qt.max,rs.max),qt.expandByPoint(Bs),qt.expandByPoint(ks);else qt.expandByPoint(rs.min),qt.expandByPoint(rs.max)}qt.getCenter(n);let i=0;for(let s=0,r=e.count;s<r;s++)xn.fromBufferAttribute(e,s),i=Math.max(i,n.distanceToSquared(xn));if(t)for(let s=0,r=t.length;s<r;s++){let a=t[s],o=this.morphTargetsRelative;for(let l=0,c=a.count;l<c;l++){if(xn.fromBufferAttribute(a,l),o)Ii.fromBufferAttribute(e,l),xn.add(Ii);i=Math.max(i,n.distanceToSquared(xn))}}if(this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius))Pe('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){Pe("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let{position:n,normal:i,uv:s}=t,r=this.getAttribute("tangent");if(r===void 0||r.count!==n.count)r=new ft(new Float32Array(4*n.count),4),this.setAttribute("tangent",r);let a=[],o=[],l=new Uint8Array(n.count);for(let y=0;y<n.count;y++)a[y]=new D,o[y]=new D;let c=new D,h=new D,u=new D,d=new Ae,m=new Ae,v=new Ae,S=new D,p=new D;function g(y,C,F){l[y]=l[C]=l[F]=1,c.fromBufferAttribute(n,y),h.fromBufferAttribute(n,C),u.fromBufferAttribute(n,F),d.fromBufferAttribute(s,y),m.fromBufferAttribute(s,C),v.fromBufferAttribute(s,F),h.sub(c),u.sub(c),m.sub(d),v.sub(d);let L=1/(m.x*v.y-v.x*m.y);if(!isFinite(L))return;S.copy(h).multiplyScalar(v.y).addScaledVector(u,-m.y).multiplyScalar(L),p.copy(u).multiplyScalar(m.x).addScaledVector(h,-v.x).multiplyScalar(L),a[y].add(S),a[C].add(S),a[F].add(S),o[y].add(p),o[C].add(p),o[F].add(p)}let w=this.groups;if(w.length===0)w=[{start:0,count:e.count}];for(let y=0,C=w.length;y<C;++y){let F=w[y],{start:L,count:H}=F;for(let N=L,U=Math.min(e.count,L+H);N<U;N+=3)g(e.getX(N+0),e.getX(N+1),e.getX(N+2))}let A=new D,M=new D,T=new D,E=new D;function f(y){T.fromBufferAttribute(i,y),E.copy(T);let C=a[y];if(A.copy(C),A.sub(T.multiplyScalar(T.dot(C))).normalize(),A.lengthSq()===0){if(Math.abs(E.x)<0.9)A.set(1,0,0);else A.set(0,1,0);A.crossVectors(E,A).normalize()}M.crossVectors(E,C);let L=M.dot(o[y])<0?-1:1;r.setXYZW(y,A.x,A.y,A.z,L)}for(let y=0,C=n.count;y<C;++y)if(l[y])f(y);this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0||n.count!==t.count)n=new ft(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let u=0,d=n.count;u<d;u++)n.setXYZ(u,0,0,0);let i=new D,s=new D,r=new D,a=new D,o=new D,l=new D,c=new D,h=new D;if(e)for(let u=0,d=e.count;u<d;u+=3){let m=e.getX(u+0),v=e.getX(u+1),S=e.getX(u+2);i.fromBufferAttribute(t,m),s.fromBufferAttribute(t,v),r.fromBufferAttribute(t,S),c.subVectors(r,s),h.subVectors(i,s),c.cross(h),a.fromBufferAttribute(n,m),o.fromBufferAttribute(n,v),l.fromBufferAttribute(n,S),a.add(c),o.add(c),l.add(c),n.setXYZ(m,a.x,a.y,a.z),n.setXYZ(v,o.x,o.y,o.z),n.setXYZ(S,l.x,l.y,l.z)}else for(let u=0,d=t.count;u<d;u+=3)i.fromBufferAttribute(t,u+0),s.fromBufferAttribute(t,u+1),r.fromBufferAttribute(t,u+2),c.subVectors(r,s),h.subVectors(i,s),c.cross(h),n.setXYZ(u+0,c.x,c.y,c.z),n.setXYZ(u+1,c.x,c.y,c.z),n.setXYZ(u+2,c.x,c.y,c.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)xn.fromBufferAttribute(e,t),xn.normalize(),e.setXYZ(t,xn.x,xn.y,xn.z)}toNonIndexed(){function e(a,o){let{array:l,itemSize:c,normalized:h}=a,u=new l.constructor(o.length*c),d=0,m=0;for(let v=0,S=o.length;v<S;v++){if(a.isInterleavedBufferAttribute)d=o[v]*a.data.stride+a.offset;else d=o[v]*c;for(let p=0;p<c;p++)u[m++]=l[d++]}return new ft(u,c,h)}if(this.index===null)return Le("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new Gt,n=this.index.array,i=this.attributes;for(let a in i){let o=i[a],l=e(o,n);t.setAttribute(a,l)}let s=this.morphAttributes;for(let a in s){let o=[],l=s[a];for(let c=0,h=l.length;c<h;c++){let u=l[c],d=e(u,n);o.push(d)}t.morphAttributes[a]=o}t.morphTargetsRelative=this.morphTargetsRelative;let r=this.groups;for(let a=0,o=r.length;a<o;a++){let l=r[a];t.addGroup(l.start,l.count,l.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,e.name=this.name,Object.keys(this.userData).length>0)e.userData=this.userData;if(this.parameters!==void 0&&this._transformed!==!0){let o=this.parameters;for(let l in o)if(o[l]!==void 0)e[l]=o[l];return e}e.data={attributes:{}};let t=this.index;if(t!==null)e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)};let n=this.attributes;for(let o in n){let l=n[o];e.data.attributes[o]=l.toJSON(e.data)}let i={},s=!1;for(let o in this.morphAttributes){let l=this.morphAttributes[o],c=[];for(let h=0,u=l.length;h<u;h++){let d=l[h];c.push(d.toJSON(e.data))}if(c.length>0)i[o]=c,s=!0}if(s)e.data.morphAttributes=i,e.data.morphTargetsRelative=this.morphTargetsRelative;let r=this.groups;if(r.length>0)e.data.groups=JSON.parse(JSON.stringify(r));let a=this.boundingSphere;if(a!==null)e.data.boundingSphere=a.toJSON();return e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;if(n!==null)this.setIndex(n.clone());let i=e.attributes;for(let l in i){let c=i[l];this.setAttribute(l,c.clone(t))}let s=e.morphAttributes;for(let l in s){let c=[],h=s[l];for(let u=0,d=h.length;u<d;u++)c.push(h[u].clone(t));this.morphAttributes[l]=c}this.morphTargetsRelative=e.morphTargetsRelative;let r=e.groups;for(let l=0,c=r.length;l<c;l++){let h=r[l];this.addGroup(h.start,h.count,h.materialIndex)}let a=e.boundingBox;if(a!==null)this.boundingBox=a.clone();let o=e.boundingSphere;if(o!==null)this.boundingSphere=o.clone();return this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}}var oa=new D,gd=new D,_d=new Ne;class jt{constructor(e=new D(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,i){return this.normal.set(e,t,n),this.constant=i,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let i=oa.subVectors(n,t).cross(gd.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(i,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let i=e.delta(oa),s=this.normal.dot(i);if(s===0){if(this.distanceToPoint(e.start)===0)return t.copy(e.start);return null}let r=-(e.start.dot(this.normal)+this.constant)/s;if(n===!0&&(r<0||r>1))return null;return t.copy(e.start).addScaledVector(i,r)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||_d.getNormalMatrix(e),i=this.coplanarPoint(oa).applyMatrix4(e),s=this.normal.applyMatrix3(n).normalize();return this.constant=-i.dot(s),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}}var xd=0;class fi extends Sn{constructor(){super();this.isMaterial=!0,Object.defineProperty(this,"id",{value:xd++}),this.uuid=Xi(),this.name="",this.type="Material",this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Fe(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=7680,this.stencilZFail=7680,this.stencilZPass=7680,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){if(this._alphaTest>0!==e>0)this.version++;this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e===void 0)return;for(let t in e){let n=e[t];if(n===void 0){Le(`Material: parameter '${t}' has value of undefined.`);continue}let i=this[t];if(i===void 0){Le(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}if(i&&i.isColor)i.set(n);else if(i&&i.isVector2&&(n&&n.isVector2)||i&&i.isEuler&&(n&&n.isEuler)||i&&i.isVector3&&(n&&n.isVector3))i.copy(n);else this[t]=n}}toJSON(e){let t=e===void 0||typeof e==="string";if(t)e={textures:{},images:{}};let n={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};if(n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor)n.color=this.color.getHex();if(this.roughness!==void 0)n.roughness=this.roughness;if(this.metalness!==void 0)n.metalness=this.metalness;if(this.sheen!==void 0)n.sheen=this.sheen;if(this.sheenColor&&this.sheenColor.isColor)n.sheenColor=this.sheenColor.getHex();if(this.sheenRoughness!==void 0)n.sheenRoughness=this.sheenRoughness;if(this.emissive&&this.emissive.isColor)n.emissive=this.emissive.getHex();if(this.emissiveIntensity!==void 0)n.emissiveIntensity=this.emissiveIntensity;if(this.specular&&this.specular.isColor)n.specular=this.specular.getHex();if(this.specularIntensity!==void 0)n.specularIntensity=this.specularIntensity;if(this.specularColor&&this.specularColor.isColor)n.specularColor=this.specularColor.getHex();if(this.shininess!==void 0)n.shininess=this.shininess;if(this.clearcoat!==void 0)n.clearcoat=this.clearcoat;if(this.clearcoatRoughness!==void 0)n.clearcoatRoughness=this.clearcoatRoughness;if(this.diffuseRoughness!==void 0)n.diffuseRoughness=this.diffuseRoughness;if(this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture)n.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(e).uuid;if(this.clearcoatMap&&this.clearcoatMap.isTexture)n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid;if(this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture)n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid;if(this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture)n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray();if(this.sheenColorMap&&this.sheenColorMap.isTexture)n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid;if(this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture)n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid;if(this.dispersion!==void 0)n.dispersion=this.dispersion;if(this.retroreflectivity!==void 0)n.retroreflectivity=this.retroreflectivity;if(this.iridescence!==void 0)n.iridescence=this.iridescence;if(this.iridescenceIOR!==void 0)n.iridescenceIOR=this.iridescenceIOR;if(this.iridescenceThicknessMinimum!==void 0)n.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum;if(this.iridescenceThicknessMaximum!==void 0)n.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum;if(this.iridescenceMap&&this.iridescenceMap.isTexture)n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid;if(this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture)n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid;if(this.anisotropy!==void 0)n.anisotropy=this.anisotropy;if(this.anisotropyRotation!==void 0)n.anisotropyRotation=this.anisotropyRotation;if(this.anisotropyMap&&this.anisotropyMap.isTexture)n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid;if(this.map&&this.map.isTexture)n.map=this.map.toJSON(e).uuid;if(this.matcap&&this.matcap.isTexture)n.matcap=this.matcap.toJSON(e).uuid;if(this.alphaMap&&this.alphaMap.isTexture)n.alphaMap=this.alphaMap.toJSON(e).uuid;if(this.lightMap&&this.lightMap.isTexture)n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity;if(this.aoMap&&this.aoMap.isTexture)n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity;if(this.bumpMap&&this.bumpMap.isTexture)n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale;if(this.normalMap&&this.normalMap.isTexture)n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray();if(this.displacementMap&&this.displacementMap.isTexture)n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias;if(this.roughnessMap&&this.roughnessMap.isTexture)n.roughnessMap=this.roughnessMap.toJSON(e).uuid;if(this.metalnessMap&&this.metalnessMap.isTexture)n.metalnessMap=this.metalnessMap.toJSON(e).uuid;if(this.emissiveMap&&this.emissiveMap.isTexture)n.emissiveMap=this.emissiveMap.toJSON(e).uuid;if(this.specularMap&&this.specularMap.isTexture)n.specularMap=this.specularMap.toJSON(e).uuid;if(this.specularIntensityMap&&this.specularIntensityMap.isTexture)n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid;if(this.specularColorMap&&this.specularColorMap.isTexture)n.specularColorMap=this.specularColorMap.toJSON(e).uuid;if(this.envMap&&this.envMap.isTexture){if(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0)n.combine=this.combine}if(this.envMapRotation!==void 0)n.envMapRotation=this.envMapRotation.toArray();if(this.envMapIntensity!==void 0)n.envMapIntensity=this.envMapIntensity;if(this.reflectivity!==void 0)n.reflectivity=this.reflectivity;if(this.refractionRatio!==void 0)n.refractionRatio=this.refractionRatio;if(this.gradientMap&&this.gradientMap.isTexture)n.gradientMap=this.gradientMap.toJSON(e).uuid;if(this.transmission!==void 0)n.transmission=this.transmission;if(this.transmissionMap&&this.transmissionMap.isTexture)n.transmissionMap=this.transmissionMap.toJSON(e).uuid;if(this.thickness!==void 0)n.thickness=this.thickness;if(this.thicknessMap&&this.thicknessMap.isTexture)n.thicknessMap=this.thicknessMap.toJSON(e).uuid;if(this.attenuationDistance!==void 0)n.attenuationDistance=this.attenuationDistance;if(this.attenuationColor!==void 0)n.attenuationColor=this.attenuationColor.getHex();if(this.size!==void 0)n.size=this.size;if(this.sizeAttenuation!==void 0)n.sizeAttenuation=this.sizeAttenuation;if(Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0)n.clippingPlanes=this.clippingPlanes.map((s)=>s.toJSON());if(this.rotation!==void 0)n.rotation=this.rotation;if(this.depthPacking!==void 0)n.depthPacking=this.depthPacking;if(this.linewidth!==void 0)n.linewidth=this.linewidth;if(this.linecap!==void 0)n.linecap=this.linecap;if(this.linejoin!==void 0)n.linejoin=this.linejoin;if(this.dashSize!==void 0)n.dashSize=this.dashSize;if(this.gapSize!==void 0)n.gapSize=this.gapSize;if(this.scale!==void 0)n.scale=this.scale;if(this.wireframe!==void 0)n.wireframe=this.wireframe;if(this.wireframeLinewidth!==void 0)n.wireframeLinewidth=this.wireframeLinewidth;if(this.wireframeLinecap!==void 0)n.wireframeLinecap=this.wireframeLinecap;if(this.wireframeLinejoin!==void 0)n.wireframeLinejoin=this.wireframeLinejoin;if(this.flatShading!==void 0)n.flatShading=this.flatShading;if(this.fog!==void 0)n.fog=this.fog;if(Object.keys(this.userData).length>0)n.userData=this.userData;function i(s){let r=[];for(let a in s){let o=s[a];delete o.metadata,r.push(o)}return r}if(t){let s=i(e.textures),r=i(e.images);if(s.length>0)n.textures=s;if(r.length>0)n.images=r}return n}fromJSON(e,t){if(e.uuid!==void 0)this.uuid=e.uuid;if(e.name!==void 0)this.name=e.name;if(e.color!==void 0&&this.color!==void 0)this.color.setHex(e.color);if(e.roughness!==void 0)this.roughness=e.roughness;if(e.metalness!==void 0)this.metalness=e.metalness;if(e.sheen!==void 0)this.sheen=e.sheen;if(e.sheenColor!==void 0)this.sheenColor=new Fe().setHex(e.sheenColor);if(e.sheenRoughness!==void 0)this.sheenRoughness=e.sheenRoughness;if(e.emissive!==void 0&&this.emissive!==void 0)this.emissive.setHex(e.emissive);if(e.specular!==void 0&&this.specular!==void 0)this.specular.setHex(e.specular);if(e.specularIntensity!==void 0)this.specularIntensity=e.specularIntensity;if(e.specularColor!==void 0&&this.specularColor!==void 0)this.specularColor.setHex(e.specularColor);if(e.shininess!==void 0)this.shininess=e.shininess;if(e.clearcoat!==void 0)this.clearcoat=e.clearcoat;if(e.clearcoatRoughness!==void 0)this.clearcoatRoughness=e.clearcoatRoughness;if(e.diffuseRoughness!==void 0)this.diffuseRoughness=e.diffuseRoughness;if(e.dispersion!==void 0)this.dispersion=e.dispersion;if(e.retroreflectivity!==void 0)this.retroreflectivity=e.retroreflectivity;if(e.iridescence!==void 0)this.iridescence=e.iridescence;if(e.iridescenceIOR!==void 0)this.iridescenceIOR=e.iridescenceIOR;if(e.iridescenceThicknessMinimum!==void 0)this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum;if(e.iridescenceThicknessMaximum!==void 0)this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum;if(e.iridescenceThicknessRange!==void 0)this.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1];if(e.transmission!==void 0)this.transmission=e.transmission;if(e.thickness!==void 0)this.thickness=e.thickness;if(e.attenuationDistance!==void 0)this.attenuationDistance=e.attenuationDistance===null?1/0:e.attenuationDistance;if(e.attenuationColor!==void 0&&this.attenuationColor!==void 0)this.attenuationColor.setHex(e.attenuationColor);if(e.anisotropy!==void 0)this.anisotropy=e.anisotropy;if(e.anisotropyRotation!==void 0)this.anisotropyRotation=e.anisotropyRotation;if(e.fog!==void 0)this.fog=e.fog;if(e.flatShading!==void 0)this.flatShading=e.flatShading;if(e.blending!==void 0)this.blending=e.blending;if(e.combine!==void 0)this.combine=e.combine;if(e.side!==void 0)this.side=e.side;if(e.shadowSide!==void 0)this.shadowSide=e.shadowSide;if(e.opacity!==void 0)this.opacity=e.opacity;if(e.transparent!==void 0)this.transparent=e.transparent;if(e.alphaTest!==void 0)this.alphaTest=e.alphaTest;if(e.alphaHash!==void 0)this.alphaHash=e.alphaHash;if(e.depthFunc!==void 0)this.depthFunc=e.depthFunc;if(e.depthTest!==void 0)this.depthTest=e.depthTest;if(e.depthWrite!==void 0)this.depthWrite=e.depthWrite;if(e.colorWrite!==void 0)this.colorWrite=e.colorWrite;if(e.clippingPlanes!==void 0)this.clippingPlanes=e.clippingPlanes.map((n)=>new jt().fromJSON(n));if(e.clipIntersection!==void 0)this.clipIntersection=e.clipIntersection;if(e.clipShadows!==void 0)this.clipShadows=e.clipShadows;if(e.depthPacking!==void 0)this.depthPacking=e.depthPacking;if(e.blendSrc!==void 0)this.blendSrc=e.blendSrc;if(e.blendDst!==void 0)this.blendDst=e.blendDst;if(e.blendEquation!==void 0)this.blendEquation=e.blendEquation;if(e.blendSrcAlpha!==void 0)this.blendSrcAlpha=e.blendSrcAlpha;if(e.blendDstAlpha!==void 0)this.blendDstAlpha=e.blendDstAlpha;if(e.blendEquationAlpha!==void 0)this.blendEquationAlpha=e.blendEquationAlpha;if(e.blendColor!==void 0&&this.blendColor!==void 0)this.blendColor.setHex(e.blendColor);if(e.blendAlpha!==void 0)this.blendAlpha=e.blendAlpha;if(e.stencilWriteMask!==void 0)this.stencilWriteMask=e.stencilWriteMask;if(e.stencilFunc!==void 0)this.stencilFunc=e.stencilFunc;if(e.stencilRef!==void 0)this.stencilRef=e.stencilRef;if(e.stencilFuncMask!==void 0)this.stencilFuncMask=e.stencilFuncMask;if(e.stencilFail!==void 0)this.stencilFail=e.stencilFail;if(e.stencilZFail!==void 0)this.stencilZFail=e.stencilZFail;if(e.stencilZPass!==void 0)this.stencilZPass=e.stencilZPass;if(e.stencilWrite!==void 0)this.stencilWrite=e.stencilWrite;if(e.wireframe!==void 0)this.wireframe=e.wireframe;if(e.wireframeLinewidth!==void 0)this.wireframeLinewidth=e.wireframeLinewidth;if(e.wireframeLinecap!==void 0)this.wireframeLinecap=e.wireframeLinecap;if(e.wireframeLinejoin!==void 0)this.wireframeLinejoin=e.wireframeLinejoin;if(e.rotation!==void 0)this.rotation=e.rotation;if(e.linewidth!==void 0)this.linewidth=e.linewidth;if(e.linecap!==void 0)this.linecap=e.linecap;if(e.linejoin!==void 0)this.linejoin=e.linejoin;if(e.dashSize!==void 0)this.dashSize=e.dashSize;if(e.gapSize!==void 0)this.gapSize=e.gapSize;if(e.scale!==void 0)this.scale=e.scale;if(e.polygonOffset!==void 0)this.polygonOffset=e.polygonOffset;if(e.polygonOffsetFactor!==void 0)this.polygonOffsetFactor=e.polygonOffsetFactor;if(e.polygonOffsetUnits!==void 0)this.polygonOffsetUnits=e.polygonOffsetUnits;if(e.dithering!==void 0)this.dithering=e.dithering;if(e.alphaToCoverage!==void 0)this.alphaToCoverage=e.alphaToCoverage;if(e.premultipliedAlpha!==void 0)this.premultipliedAlpha=e.premultipliedAlpha;if(e.forceSinglePass!==void 0)this.forceSinglePass=e.forceSinglePass;if(e.allowOverride!==void 0)this.allowOverride=e.allowOverride;if(e.visible!==void 0)this.visible=e.visible;if(e.toneMapped!==void 0)this.toneMapped=e.toneMapped;if(e.userData!==void 0)this.userData=e.userData;if(e.vertexColors!==void 0)if(typeof e.vertexColors==="number")this.vertexColors=e.vertexColors>0;else this.vertexColors=e.vertexColors;if(e.size!==void 0)this.size=e.size;if(e.sizeAttenuation!==void 0)this.sizeAttenuation=e.sizeAttenuation;if(e.map!==void 0)this.map=t[e.map]||null;if(e.matcap!==void 0)this.matcap=t[e.matcap]||null;if(e.alphaMap!==void 0)this.alphaMap=t[e.alphaMap]||null;if(e.bumpMap!==void 0)this.bumpMap=t[e.bumpMap]||null;if(e.bumpScale!==void 0)this.bumpScale=e.bumpScale;if(e.normalMap!==void 0)this.normalMap=t[e.normalMap]||null;if(e.normalMapType!==void 0)this.normalMapType=e.normalMapType;if(e.normalScale!==void 0){let n=e.normalScale;if(Array.isArray(n)===!1)n=[n,n];this.normalScale=new Ae().fromArray(n)}if(e.displacementMap!==void 0)this.displacementMap=t[e.displacementMap]||null;if(e.displacementScale!==void 0)this.displacementScale=e.displacementScale;if(e.displacementBias!==void 0)this.displacementBias=e.displacementBias;if(e.roughnessMap!==void 0)this.roughnessMap=t[e.roughnessMap]||null;if(e.metalnessMap!==void 0)this.metalnessMap=t[e.metalnessMap]||null;if(e.emissiveMap!==void 0)this.emissiveMap=t[e.emissiveMap]||null;if(e.emissiveIntensity!==void 0)this.emissiveIntensity=e.emissiveIntensity;if(e.specularMap!==void 0)this.specularMap=t[e.specularMap]||null;if(e.specularIntensityMap!==void 0)this.specularIntensityMap=t[e.specularIntensityMap]||null;if(e.specularColorMap!==void 0)this.specularColorMap=t[e.specularColorMap]||null;if(e.envMap!==void 0)this.envMap=t[e.envMap]||null;if(e.envMapRotation!==void 0)this.envMapRotation.fromArray(e.envMapRotation);if(e.envMapIntensity!==void 0)this.envMapIntensity=e.envMapIntensity;if(e.reflectivity!==void 0)this.reflectivity=e.reflectivity;if(e.refractionRatio!==void 0)this.refractionRatio=e.refractionRatio;if(e.lightMap!==void 0)this.lightMap=t[e.lightMap]||null;if(e.lightMapIntensity!==void 0)this.lightMapIntensity=e.lightMapIntensity;if(e.aoMap!==void 0)this.aoMap=t[e.aoMap]||null;if(e.aoMapIntensity!==void 0)this.aoMapIntensity=e.aoMapIntensity;if(e.gradientMap!==void 0)this.gradientMap=t[e.gradientMap]||null;if(e.clearcoatMap!==void 0)this.clearcoatMap=t[e.clearcoatMap]||null;if(e.clearcoatRoughnessMap!==void 0)this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null;if(e.clearcoatNormalMap!==void 0)this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null;if(e.clearcoatNormalScale!==void 0)this.clearcoatNormalScale=new Ae().fromArray(e.clearcoatNormalScale);if(e.diffuseRoughnessMap!==void 0)this.diffuseRoughnessMap=t[e.diffuseRoughnessMap]||null;if(e.iridescenceMap!==void 0)this.iridescenceMap=t[e.iridescenceMap]||null;if(e.iridescenceThicknessMap!==void 0)this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null;if(e.transmissionMap!==void 0)this.transmissionMap=t[e.transmissionMap]||null;if(e.thicknessMap!==void 0)this.thicknessMap=t[e.thicknessMap]||null;if(e.anisotropyMap!==void 0)this.anisotropyMap=t[e.anisotropyMap]||null;if(e.sheenColorMap!==void 0)this.sheenColorMap=t[e.sheenColorMap]||null;if(e.sheenRoughnessMap!==void 0)this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null;return this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let i=t.length;n=Array(i);for(let s=0;s!==i;++s)n[s]=t[s].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){if(e===!0)this.version++}}var Pn=new D,la=new D,zs=new D,Hs=new D;class gs{constructor(e=new D,t=new D(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,Pn)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);if(n<0)return t.copy(this.origin);return t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=Pn.subVectors(e,this.origin).dot(this.direction);if(t<0)return this.origin.distanceToSquared(e);return Pn.copy(this.origin).addScaledVector(this.direction,t),Pn.distanceToSquared(e)}distanceSqToSegment(e,t,n,i){la.copy(e).add(t).multiplyScalar(0.5),zs.copy(t).sub(e).normalize(),Hs.copy(this.origin).sub(la);let s=e.distanceTo(t)*0.5,r=-this.direction.dot(zs),a=Hs.dot(this.direction),o=-Hs.dot(zs),l=Hs.lengthSq(),c=Math.abs(1-r*r),h,u,d,m;if(c>0)if(h=r*o-a,u=r*a-o,m=s*c,h>=0)if(u>=-m)if(u<=m){let v=1/c;h*=v,u*=v,d=h*(h+r*u+2*a)+u*(r*h+u+2*o)+l}else u=s,h=Math.max(0,-(r*u+a)),d=-h*h+u*(u+2*o)+l;else u=-s,h=Math.max(0,-(r*u+a)),d=-h*h+u*(u+2*o)+l;else if(u<=-m)h=Math.max(0,-(-r*s+a)),u=h>0?-s:Math.min(Math.max(-s,-o),s),d=-h*h+u*(u+2*o)+l;else if(u<=m)h=0,u=Math.min(Math.max(-s,-o),s),d=u*(u+2*o)+l;else h=Math.max(0,-(r*s+a)),u=h>0?s:Math.min(Math.max(-s,-o),s),d=-h*h+u*(u+2*o)+l;else u=r>0?-s:s,h=Math.max(0,-(r*u+a)),d=-h*h+u*(u+2*o)+l;if(n)n.copy(this.origin).addScaledVector(this.direction,h);if(i)i.copy(la).addScaledVector(zs,u);return d}intersectSphere(e,t){if(e.radius<0)return null;Pn.subVectors(e.center,this.origin);let n=Pn.dot(this.direction),i=Pn.dot(Pn)-n*n,s=e.radius*e.radius;if(i>s)return null;let r=Math.sqrt(s-i),a=n-r,o=n+r;if(o<0)return null;if(a<0)return this.at(o,t);return this.at(a,t)}intersectsSphere(e){if(e.radius<0)return!1;return this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0){if(e.distanceToPoint(this.origin)===0)return 0;return null}let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);if(n===null)return null;return this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);if(t===0)return!0;if(e.normal.dot(this.direction)*t<0)return!0;return!1}intersectBox(e,t){let n,i,s,r,a,o,l=1/this.direction.x,c=1/this.direction.y,h=1/this.direction.z,u=this.origin;if(l>=0)n=(e.min.x-u.x)*l,i=(e.max.x-u.x)*l;else n=(e.max.x-u.x)*l,i=(e.min.x-u.x)*l;if(c>=0)s=(e.min.y-u.y)*c,r=(e.max.y-u.y)*c;else s=(e.max.y-u.y)*c,r=(e.min.y-u.y)*c;if(n>r||s>i)return null;if(s>n||isNaN(n))n=s;if(r<i||isNaN(i))i=r;if(h>=0)a=(e.min.z-u.z)*h,o=(e.max.z-u.z)*h;else a=(e.max.z-u.z)*h,o=(e.min.z-u.z)*h;if(n>o||a>i)return null;if(a>n||n!==n)n=a;if(o<i||i!==i)i=o;if(i<0)return null;return this.at(n>=0?n:i,t)}intersectsBox(e){return this.intersectBox(e,Pn)!==null}intersectTriangle(e,t,n,i,s){let r=this.origin,a=this.direction,{x:o,y:l,z:c}=a,h=e.x-r.x,u=e.y-r.y,d=e.z-r.z,m=t.x-r.x,v=t.y-r.y,S=t.z-r.z,p=n.x-r.x,g=n.y-r.y,w=n.z-r.z,A=Math.abs(o),M=Math.abs(l),T=Math.abs(c),E,f,y,C,F,L,H,N,U,q,Q,k;if(A>=M&&A>=T)if(y=o,L=h,U=m,k=p,o>=0)E=l,f=c,C=u,F=d,H=v,N=S,q=g,Q=w;else E=c,f=l,C=d,F=u,H=S,N=v,q=w,Q=g;else if(M>=T)if(y=l,L=u,U=v,k=g,l>=0)E=c,f=o,C=d,F=h,H=S,N=m,q=w,Q=p;else E=o,f=c,C=h,F=d,H=m,N=S,q=p,Q=w;else if(y=c,L=d,U=S,k=w,c>=0)E=o,f=l,C=h,F=u,H=m,N=v,q=p,Q=g;else E=l,f=o,C=u,F=h,H=v,N=m,q=g,Q=p;if(y===0)return null;let te=E/y,X=f/y,j=1/y,Se=C-te*L,_e=F-X*L,J=H-te*U,ne=N-X*U,ye=q-te*k,Re=Q-X*k,Ce=ye*ne-Re*J,be=Se*Re-_e*ye,Qe=J*_e-ne*Se;if(i){if(Ce<0||be<0||Qe<0)return null}else if((Ce<0||be<0||Qe<0)&&(Ce>0||be>0||Qe>0))return null;let We=Ce+be+Qe;if(We===0)return null;let Oe=j*(Ce*L+be*U+Qe*k);if(We>0?Oe<0:Oe>0)return null;return this.at(Oe/We,s)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class _s extends fi{constructor(e){super();this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Fe(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Dn,this.combine=0,this.reflectivity=1,this.refractionRatio=0.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}}var lc=new ct,ni=new gs,Gs=new ms,cc=new D,Vs=new D,Ws=new D,Xs=new D,hc=new D,uc=new D,dc=new D,qs=new Ae,Ys=new Ae,$s=new Ae,ca=new it,Zs=new it,fc=new D,Js=new D;class Nt extends Yt{constructor(e=new Gt,t=new _s){super();this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){if(super.copy(e,t),e.morphTargetInfluences!==void 0)this.morphTargetInfluences=e.morphTargetInfluences.slice();else this.morphTargetInfluences=void 0;if(e.morphTargetDictionary!==void 0)this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary);else this.morphTargetDictionary=void 0;return this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this.count=e.count,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=i.length;s<r;s++){let a=i[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}getVertexPosition(e,t){return this.getVertexAttribute("position",e,t)}getVertexAttribute(e,t,n){let i=this.geometry,s=i.attributes[e],r=i.morphAttributes[e],a=i.morphTargetsRelative;n.fromBufferAttribute(s,t);let o=this.morphTargetInfluences;if(r&&o){Zs.setScalar(0);for(let l=0,c=r.length;l<c;l++){let h=o[l];if(h===0)continue;if(ca.fromBufferAttribute(r[l],t),a)Zs.addScaledVector(ca,h);else Zs.addScaledVector(ca.sub(n),h)}n.add(Zs)}return n}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,i=this.material,s=this.matrixWorld;if(i===void 0)return;if(n.boundingSphere===null)n.computeBoundingSphere();if(Gs.copy(n.boundingSphere),Gs.applyMatrix4(s),ni.copy(e.ray).recast(e.near),Gs.containsPoint(ni.origin)===!1){if(ni.intersectSphere(Gs,cc)===null)return;if(ni.origin.distanceToSquared(cc)>(e.far-e.near)**2)return}if(lc.copy(s).invert(),ni.copy(e.ray).applyMatrix4(lc),n.boundingBox!==null){if(ni.intersectsBox(n.boundingBox)===!1)return}this._computeIntersections(e,t,ni)}_computeIntersections(e,t,n){let i,s=this.geometry,r=this.material,a=s.index,o=s.attributes.position,l=s.attributes.uv,c=s.attributes.uv1,h=s.attributes.normal,{groups:u,drawRange:d}=s;if(a!==null)if(Array.isArray(r))for(let m=0,v=u.length;m<v;m++){let S=u[m],p=r[S.materialIndex],g=Math.max(S.start,d.start),w=Math.min(a.count,Math.min(S.start+S.count,d.start+d.count));for(let A=g,M=w;A<M;A+=3){let T=a.getX(A),E=a.getX(A+1),f=a.getX(A+2);if(i=Ks(this,p,e,n,l,c,h,T,E,f),i)i.faceIndex=Math.floor(A/3),i.face.materialIndex=S.materialIndex,t.push(i)}}else{let m=Math.max(0,d.start),v=Math.min(a.count,d.start+d.count);for(let S=m,p=v;S<p;S+=3){let g=a.getX(S),w=a.getX(S+1),A=a.getX(S+2);if(i=Ks(this,r,e,n,l,c,h,g,w,A),i)i.faceIndex=Math.floor(S/3),t.push(i)}}else if(o!==void 0)if(Array.isArray(r))for(let m=0,v=u.length;m<v;m++){let S=u[m],p=r[S.materialIndex],g=Math.max(S.start,d.start),w=Math.min(o.count,Math.min(S.start+S.count,d.start+d.count));for(let A=g,M=w;A<M;A+=3){let T=A,E=A+1,f=A+2;if(i=Ks(this,p,e,n,l,c,h,T,E,f),i)i.faceIndex=Math.floor(A/3),i.face.materialIndex=S.materialIndex,t.push(i)}}else{let m=Math.max(0,d.start),v=Math.min(o.count,d.start+d.count);for(let S=m,p=v;S<p;S+=3){let g=S,w=S+1,A=S+2;if(i=Ks(this,r,e,n,l,c,h,g,w,A),i)i.faceIndex=Math.floor(S/3),t.push(i)}}}}function vd(e,t,n,i,s,r,a,o){let l;if(t.side===1)l=i.intersectTriangle(a,r,s,!0,o);else l=i.intersectTriangle(s,r,a,t.side===0,o);if(l===null)return null;Js.copy(o),Js.applyMatrix4(e.matrixWorld);let c=n.ray.origin.distanceTo(Js);if(c<n.near||c>n.far)return null;return{distance:c,point:Js.clone(),object:e}}function Ks(e,t,n,i,s,r,a,o,l,c){e.getVertexAttribute("position",o,Vs),e.getVertexAttribute("position",l,Ws),e.getVertexAttribute("position",c,Xs);let h=vd(e,t,n,i,Vs,Ws,Xs,fc);if(h){let u=new D;if(Ln.getBarycoord(fc,Vs,Ws,Xs,u),s)e.getVertexAttribute("uv",o,qs),e.getVertexAttribute("uv",l,Ys),e.getVertexAttribute("uv",c,$s),h.uv=new Ae().addScaledVector(qs,u.x).addScaledVector(Ys,u.y).addScaledVector($s,u.z);if(r)e.getVertexAttribute("uv1",o,qs),e.getVertexAttribute("uv1",l,Ys),e.getVertexAttribute("uv1",c,$s),h.uv1=new Ae().addScaledVector(qs,u.x).addScaledVector(Ys,u.y).addScaledVector($s,u.z);if(a){if(e.getVertexAttribute("normal",o,hc),e.getVertexAttribute("normal",l,uc),e.getVertexAttribute("normal",c,dc),h.normal=new D().addScaledVector(hc,u.x).addScaledVector(uc,u.y).addScaledVector(dc,u.z),h.normal.dot(i.direction)>0)h.normal.multiplyScalar(-1)}let d={a:o,b:l,c,normal:new D,materialIndex:0};Ln.getNormal(Vs,Ws,Xs,d.normal),h.face=d,h.barycoord=u}return h}class qi extends Mt{constructor(e=null,t=1,n=1,i,s,r,a,o,l=1003,c=1003,h,u){super(null,r,a,o,l,c,i,s,h,u);this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}var ii=new ms,yd=new Ae(0.5,0.5),js=new D;class si{constructor(e=new jt,t=new jt,n=new jt,i=new jt,s=new jt,r=new jt){this.planes=[e,t,n,i,s,r]}set(e,t,n,i,s,r){let a=this.planes;return a[0].copy(e),a[1].copy(t),a[2].copy(n),a[3].copy(i),a[4].copy(s),a[5].copy(r),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=2000,n=!1){let i=this.planes,s=e.elements,r=s[0],a=s[1],o=s[2],l=s[3],c=s[4],h=s[5],u=s[6],d=s[7],m=s[8],v=s[9],S=s[10],p=s[11],g=s[12],w=s[13],A=s[14],M=s[15];if(i[0].setComponents(l-r,d-c,p-m,M-g).normalize(),i[1].setComponents(l+r,d+c,p+m,M+g).normalize(),i[2].setComponents(l+a,d+h,p+v,M+w).normalize(),i[3].setComponents(l-a,d-h,p-v,M-w).normalize(),n)i[4].setComponents(o,u,S,A).normalize(),i[5].setComponents(l-o,d-u,p-S,M-A).normalize();else if(i[4].setComponents(l-o,d-u,p-S,M-A).normalize(),t===2000)i[5].setComponents(l+o,d+u,p+S,M+A).normalize();else if(t===2001)i[5].setComponents(o,u,S,A).normalize();else throw Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0){if(e.boundingSphere===null)e.computeBoundingSphere();ii.copy(e.boundingSphere).applyMatrix4(e.matrixWorld)}else{let t=e.geometry;if(t.boundingSphere===null)t.computeBoundingSphere();ii.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(ii)}intersectsSprite(e){ii.center.set(0,0,0);let t=yd.distanceTo(e.center);return ii.radius=0.7071067811865476+t,ii.applyMatrix4(e.matrixWorld),this.intersectsSphere(ii)}intersectsSphere(e){let t=this.planes,n=e.center,i=-e.radius;for(let s=0;s<6;s++)if(t[s].distanceToPoint(n)<i)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let i=t[n];if(js.x=i.normal.x>0?e.max.x:e.min.x,js.y=i.normal.y>0?e.max.y:e.min.y,js.z=i.normal.z>0?e.max.z:e.min.z,i.distanceToPoint(js)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}var pc=new ct;class vr{constructor(){this.coordinateSystem=2000,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,n=this._frustums;for(let i=0;i<t.length;i++){let s=t[i];if(pc.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse),n[i]===void 0)n[i]=new si;n[i].setFromProjectionMatrix(pc,s.coordinateSystem,s.reversedDepth)}return this._count=t.length,this}getFrustum(e){return this._frustums[e]}intersectsObject(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let n=0;n<this._count;n++)if(t[n].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,n=e._frustums;for(let i=0;i<e._count;i++){if(t[i]===void 0)t[i]=new si;t[i].copy(n[i])}return this._count=e._count,this}clone(){return new vr().copy(this)}}class yr extends Mt{constructor(e=[],t=301,n,i,s,r,a,o,l,c){super(e,t,n,i,s,r,a,o,l,c);this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}}class br extends Mt{constructor(e,t,n,i,s,r,a,o,l){super(e,t,n,i,s,r,a,o,l);this.isCanvasTexture=!0,this.needsUpdate=!0}}class qn extends Mt{constructor(e,t,n=1014,i,s,r,a=1003,o=1003,l,c=1026,h=1){if(c!==1026&&c!==1027)throw Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let u={width:e,height:t,depth:h};super(u,i,s,r,a,o,c,n,l);this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new fs(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}}class Sr extends qn{constructor(e,t=1014,n=301,i,s,r=1003,a=1003,o,l=1026){let c={width:e,height:e,depth:1},h=[c,c,c,c,c,c];super(e,e,t,n,i,s,r,a,o,l);this.image=h,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}}class Mr extends Mt{constructor(e=null){super();this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}}class Yi extends Gt{constructor(e=1,t=1,n=1,i=1,s=1,r=1){super();this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:i,heightSegments:s,depthSegments:r};let a=this;i=Math.floor(i),s=Math.floor(s),r=Math.floor(r);let o=[],l=[],c=[],h=[],u=0,d=0;m("z","y","x",-1,-1,n,t,e,r,s,0),m("z","y","x",1,-1,n,t,-e,r,s,1),m("x","z","y",1,1,e,n,t,i,r,2),m("x","z","y",1,-1,e,n,-t,i,r,3),m("x","y","z",1,-1,e,t,n,i,s,4),m("x","y","z",-1,-1,e,t,-n,i,s,5),this.setIndex(o),this.setAttribute("position",new Tt(l,3)),this.setAttribute("normal",new Tt(c,3)),this.setAttribute("uv",new Tt(h,2));function m(v,S,p,g,w,A,M,T,E,f,y){let C=A/E,F=M/f,L=A/2,H=M/2,N=T/2,U=E+1,q=f+1,Q=0,k=0,te=new D;for(let X=0;X<q;X++){let j=X*F-H;for(let Se=0;Se<U;Se++){let _e=Se*C-L;te[v]=_e*g,te[S]=j*w,te[p]=N,l.push(te.x,te.y,te.z),te[v]=0,te[S]=0,te[p]=T>0?1:-1,c.push(te.x,te.y,te.z),h.push(Se/E),h.push(1-X/f),Q+=1}}for(let X=0;X<f;X++)for(let j=0;j<E;j++){let Se=u+j+U*X,_e=u+j+U*(X+1),J=u+(j+1)+U*(X+1),ne=u+(j+1)+U*X;o.push(Se,_e,ne),o.push(_e,J,ne),k+=6}a.addGroup(d,k,y),d+=k,u+=Q}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Yi(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}}class xs extends Gt{constructor(e=1,t=1,n=1,i=32,s=1,r=!1,a=0,o=Math.PI*2){super();this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:i,heightSegments:s,openEnded:r,thetaStart:a,thetaLength:o};let l=this;i=Math.floor(i),s=Math.floor(s);let c=[],h=[],u=[],d=[],m=0,v=[],S=n/2,p=0;if(g(),r===!1){if(e>0)w(!0);if(t>0)w(!1)}this.setIndex(c),this.setAttribute("position",new Tt(h,3)),this.setAttribute("normal",new Tt(u,3)),this.setAttribute("uv",new Tt(d,2));function g(){let A=new D,M=new D,T=0,E=(t-e)/n;for(let f=0;f<=s;f++){let y=[],C=f/s,F=C*(t-e)+e;for(let L=0;L<=i;L++){let H=L/i,N=H*o+a,U=Math.sin(N),q=Math.cos(N);M.x=F*U,M.y=-C*n+S,M.z=F*q,h.push(M.x,M.y,M.z),A.set(U,E,q).normalize(),u.push(A.x,A.y,A.z),d.push(H,1-C),y.push(m++)}v.push(y)}for(let f=0;f<i;f++)for(let y=0;y<s;y++){let C=v[y][f],F=v[y+1][f],L=v[y+1][f+1],H=v[y][f+1];if(e>0||y!==0)c.push(C,F,H),T+=3;if(t>0||y!==s-1)c.push(F,L,H),T+=3}l.addGroup(p,T,0),p+=T}function w(A){let M=m,T=new Ae,E=new D,f=0,y=A===!0?e:t,C=A===!0?1:-1;for(let L=1;L<=i;L++)h.push(0,S*C,0),u.push(0,C,0),d.push(0.5,0.5),m++;let F=m;for(let L=0;L<=i;L++){let N=L/i*o+a,U=Math.cos(N),q=Math.sin(N);E.x=y*q,E.y=S*C,E.z=y*U,h.push(E.x,E.y,E.z),u.push(0,C,0),T.x=U*0.5+0.5,T.y=q*0.5*C+0.5,d.push(T.x,T.y),m++}for(let L=0;L<i;L++){let H=M+L,N=F+L;if(A===!0)c.push(N,N+1,H);else c.push(N+1,N,H);f+=3}l.addGroup(p,f,A===!0?1:2),p+=f}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new xs(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}}class pi extends Gt{constructor(e=1,t=1,n=1,i=1){super();this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:i};let s=e/2,r=t/2,a=Math.floor(n),o=Math.floor(i),l=a+1,c=o+1,h=e/a,u=t/o,d=[],m=[],v=[],S=[];for(let p=0;p<c;p++){let g=p*u-r;for(let w=0;w<l;w++){let A=w*h-s;m.push(A,-g,0),v.push(0,0,1),S.push(w/a),S.push(1-p/o)}}for(let p=0;p<o;p++)for(let g=0;g<a;g++){let w=g+l*p,A=g+l*(p+1),M=g+1+l*(p+1),T=g+1+l*p;d.push(w,A,T),d.push(A,M,T)}this.setIndex(d),this.setAttribute("position",new Tt(m,3)),this.setAttribute("normal",new Tt(v,3)),this.setAttribute("uv",new Tt(S,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new pi(e.width,e.height,e.widthSegments,e.heightSegments)}}class $i extends Gt{constructor(e=1,t=32,n=16,i=0,s=Math.PI*2,r=0,a=Math.PI){super();this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:i,phiLength:s,thetaStart:r,thetaLength:a},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let o=Math.min(r+a,Math.PI),l=0,c=[],h=new D,u=new D,d=[],m=[],v=[],S=[];for(let p=0;p<=n;p++){let g=[],w=p/n,A=r+w*a,M=e*Math.cos(A),T=Math.sqrt(e*e-M*M),E=0;if(p===0&&r===0)E=0.5/t;else if(p===n&&o===Math.PI)E=-0.5/t;for(let f=0;f<=t;f++){let y=f/t,C=i+y*s;h.x=-T*Math.cos(C),h.y=M,h.z=T*Math.sin(C),m.push(h.x,h.y,h.z),u.copy(h).normalize(),v.push(u.x,u.y,u.z),S.push(y+E,1-w),g.push(l++)}c.push(g)}for(let p=0;p<n;p++)for(let g=0;g<t;g++){let w=c[p][g+1],A=c[p][g],M=c[p+1][g],T=c[p+1][g+1];if(p!==0||r>0)d.push(w,A,T);if(p!==n-1||o<Math.PI)d.push(A,M,T)}this.setIndex(d),this.setAttribute("position",new Tt(m,3)),this.setAttribute("normal",new Tt(v,3)),this.setAttribute("uv",new Tt(S,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new $i(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}}function mi(e){let t={};for(let n in e){t[n]={};for(let i in e[n]){let s=e[n][i];if(mc(s))if(s.isRenderTargetTexture)Le("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[n][i]=null;else t[n][i]=s.clone();else if(Array.isArray(s))if(mc(s[0])){let r=[];for(let a=0,o=s.length;a<o;a++)r[a]=s[a].clone();t[n][i]=r}else t[n][i]=s.slice();else t[n][i]=s}}return t}function Ut(e){let t={};for(let n=0;n<e.length;n++){let i=mi(e[n]);for(let s in i)t[s]=i[s]}return t}function mc(e){return e&&(e.isColor||e.isMatrix3||e.isMatrix4||e.isVector2||e.isVector3||e.isVector4||e.isTexture||e.isQuaternion)}function bd(e){let t=[];for(let n=0;n<e.length;n++)t.push(e[n].clone());return t}function So(e){let t=e.getRenderTarget();if(t===null)return e.outputColorSpace;if(t.isXRRenderTarget===!0)return t.texture.colorSpace;return $e.workingColorSpace}var wr={clone:mi,merge:Ut},Sd=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Md=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class mn extends fi{constructor(e){super();if(this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Sd,this.fragmentShader=Md,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0)this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=mi(e.uniforms),this.uniformsGroups=bd(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.linewidth=e.linewidth,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let i in this.uniforms){let r=this.uniforms[i].value;if(r&&r.isTexture)t.uniforms[i]={type:"t",value:r.toJSON(e).uuid};else if(r&&r.isColor)t.uniforms[i]={type:"c",value:r.getHex()};else if(r&&r.isVector2)t.uniforms[i]={type:"v2",value:r.toArray()};else if(r&&r.isVector3)t.uniforms[i]={type:"v3",value:r.toArray()};else if(r&&r.isVector4)t.uniforms[i]={type:"v4",value:r.toArray()};else if(r&&r.isMatrix3)t.uniforms[i]={type:"m3",value:r.toArray()};else if(r&&r.isMatrix4)t.uniforms[i]={type:"m4",value:r.toArray()};else t.uniforms[i]={value:r}}if(Object.keys(this.defines).length>0)t.defines=this.defines;t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let i in this.extensions)if(this.extensions[i]===!0)n[i]=!0;if(Object.keys(n).length>0)t.extensions=n;return t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let i=e.uniforms[n];switch(this.uniforms[n]={},i.type){case"t":this.uniforms[n].value=t[i.value]||null;break;case"c":this.uniforms[n].value=new Fe().setHex(i.value);break;case"v2":this.uniforms[n].value=new Ae().fromArray(i.value);break;case"v3":this.uniforms[n].value=new D().fromArray(i.value);break;case"v4":this.uniforms[n].value=new it().fromArray(i.value);break;case"m3":this.uniforms[n].value=new Ne().fromArray(i.value);break;case"m4":this.uniforms[n].value=new ct().fromArray(i.value);break;default:this.uniforms[n].value=i.value}}if(e.defines!==void 0)this.defines=e.defines;if(e.vertexShader!==void 0)this.vertexShader=e.vertexShader;if(e.fragmentShader!==void 0)this.fragmentShader=e.fragmentShader;if(e.glslVersion!==void 0)this.glslVersion=e.glslVersion;if(e.extensions!==void 0)for(let n in e.extensions)this.extensions[n]=e.extensions[n];if(e.lights!==void 0)this.lights=e.lights;if(e.clipping!==void 0)this.clipping=e.clipping;return this}}class Mo extends mn{constructor(e){super(e);this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}}class gi extends fi{constructor(e){super();this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Fe(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Fe(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new Ae(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Dn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}}class Mn extends gi{constructor(e){super();this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new Ae(1,1),this.clearcoatNormalMap=null,this.diffuseRoughnessMap=null,this.ior=1.5,this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessMinimum=100,this.iridescenceThicknessMaximum=400,this.iridescenceThicknessMap=null,this.sheenColor=new Fe(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new Fe(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new Fe(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._diffuseRoughness=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(e)}get anisotropy(){return this._anisotropy}set anisotropy(e){if(this._anisotropy>0!==e>0)this.version++;this._anisotropy=e}get clearcoat(){return this._clearcoat}set clearcoat(e){if(this._clearcoat>0!==e>0)this.version++;this._clearcoat=e}get diffuseRoughness(){return this._diffuseRoughness}set diffuseRoughness(e){if(this._diffuseRoughness>0!==e>0)this.version++;this._diffuseRoughness=e}get iridescence(){return this._iridescence}set iridescence(e){if(this._iridescence>0!==e>0)this.version++;this._iridescence=e}get dispersion(){return this._dispersion}set dispersion(e){if(this._dispersion>0!==e>0)this.version++;this._dispersion=e}get reflectivity(){return ke(2.5*(this.ior-1)/(this.ior+1),0,1)}set reflectivity(e){this.ior=(1+0.4*e)/(1-0.4*e)}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(e){if(this._retroreflectivity>0!==e>0)this.version++;this._retroreflectivity=e}get sheen(){return this._sheen}set sheen(e){if(this._sheen>0!==e>0)this.version++;this._sheen=e}get transmission(){return this._transmission}set transmission(e){if(this._transmission>0!==e>0)this.version++;this._transmission=e}get iridescenceThicknessRange(){return Qt('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),[this.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum]}set iridescenceThicknessRange(e){Qt('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),this.iridescenceThicknessMinimum=e[0],this.iridescenceThicknessMaximum=e[1]}copy(e){return super.copy(e),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=e.anisotropy,this.anisotropyRotation=e.anisotropyRotation,this.anisotropyMap=e.anisotropyMap,this.clearcoat=e.clearcoat,this.clearcoatMap=e.clearcoatMap,this.clearcoatRoughness=e.clearcoatRoughness,this.clearcoatRoughnessMap=e.clearcoatRoughnessMap,this.clearcoatNormalMap=e.clearcoatNormalMap,this.clearcoatNormalScale.copy(e.clearcoatNormalScale),this.diffuseRoughness=e.diffuseRoughness,this.diffuseRoughnessMap=e.diffuseRoughnessMap,this.dispersion=e.dispersion,this.ior=e.ior,this.iridescence=e.iridescence,this.iridescenceMap=e.iridescenceMap,this.iridescenceIOR=e.iridescenceIOR,this.iridescenceThicknessMinimum=e.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum=e.iridescenceThicknessMaximum,this.iridescenceThicknessMap=e.iridescenceThicknessMap,this.retroreflectivity=e.retroreflectivity,this.sheen=e.sheen,this.sheenColor.copy(e.sheenColor),this.sheenColorMap=e.sheenColorMap,this.sheenRoughness=e.sheenRoughness,this.sheenRoughnessMap=e.sheenRoughnessMap,this.transmission=e.transmission,this.transmissionMap=e.transmissionMap,this.thickness=e.thickness,this.thicknessMap=e.thicknessMap,this.attenuationDistance=e.attenuationDistance,this.attenuationColor.copy(e.attenuationColor),this.specularIntensity=e.specularIntensity,this.specularIntensityMap=e.specularIntensityMap,this.specularColor.copy(e.specularColor),this.specularColorMap=e.specularColorMap,this}}class wo extends fi{constructor(e){super();this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=3200,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}}class Eo extends fi{constructor(e){super();this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}}function Di(e,t){if(!e||e.constructor===t)return e;if(typeof t.BYTES_PER_ELEMENT==="number")return new t(e);return Array.prototype.slice.call(e)}function Qs(e){return e!==void 0&&e.inTangents!==void 0&&e.outTangents!==void 0}class _i{constructor(e,t,n,i){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=i!==void 0?i:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,i=t[n],s=t[n-1];n:{e:{let r;t:{i:if(!(e<i)){for(let a=n+2;;){if(i===void 0){if(e<s)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(s=i,i=t[++n],e<i)break e}r=t.length;break t}if(!(e>=s)){let a=t[1];if(e<a)n=2,s=a;for(let o=n-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===o)break;if(i=s,s=t[--n-1],e>=s)break e}r=n,n=0;break t}break n}while(n<r){let a=n+r>>>1;if(e<t[a])r=a;else n=a+1}if(i=t[n],s=t[n-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,s,i)}return this.interpolate_(n,s,e,i)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,s=e*i;for(let r=0;r!==i;++r)t[r]=n[s+r];return t}interpolate_(){throw Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}}class To extends _i{constructor(e,t,n,i){super(e,t,n,i);this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:2400,endingEnd:2400}}intervalChanged_(e,t,n){let i=this.parameterPositions,s=e-2,r=e+1,a=i[s],o=i[r];if(a===void 0)switch(this.getSettings_().endingStart){case 2401:s=e,a=2*t-n;break;case 2402:s=i.length-2,a=t+i[s]-i[s+1];break;default:s=e,a=n}if(o===void 0)switch(this.getSettings_().endingEnd){case 2401:r=e,o=2*n-t;break;case 2402:r=1,o=n+i[1]-i[0];break;default:r=e-1,o=t}let l=(n-t)*0.5,c=this.valueSize;this._weightPrev=l/(t-a),this._weightNext=l/(o-n),this._offsetPrev=s*c,this._offsetNext=r*c}interpolate_(e,t,n,i){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=e*a,l=o-a,c=this._offsetPrev,h=this._offsetNext,u=this._weightPrev,d=this._weightNext,m=(n-t)/(i-t),v=m*m,S=v*m,p=-u*S+2*u*v-u*m,g=(1+u)*S+(-1.5-2*u)*v+(-0.5+u)*m+1,w=(-1-d)*S+(1.5+d)*v+0.5*m,A=d*S-d*v;for(let M=0;M!==a;++M)s[M]=p*r[c+M]+g*r[l+M]+w*r[o+M]+A*r[h+M];return s}}class Ao extends _i{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=e*a,l=o-a,c=(n-t)/(i-t),h=1-c;for(let u=0;u!==a;++u)s[u]=r[l+u]*h+r[o+u]*c;return s}}class Ro extends _i{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e){return this.copySampleValue_(e-1)}}class Co extends _i{interpolate_(e,t,n,i){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=e*a,l=o-a,c=this.inTangents,h=this.outTangents;if(!c||!h){let m=(n-t)/(i-t),v=1-m;for(let S=0;S!==a;++S)s[S]=r[l+S]*v+r[o+S]*m;return s}let u=a*2,d=e-1;for(let m=0;m!==a;++m){let v=r[l+m],S=r[o+m],p=d*u+m*2,g=h[p],w=h[p+1],A=e*u+m*2,M=c[A],T=c[A+1],E=Ed(n,t,g,M,i);s[m]=Eh(E,v,w,T,S)}return s}}function Eh(e,t,n,i,s){let r=1-e;return r*r*r*t+3*r*r*e*n+3*r*e*e*i+e*e*e*s}function wd(e,t,n,i,s){let r=1-e;return 3*r*r*(n-t)+6*r*e*(i-n)+3*e*e*(s-i)}function Ed(e,t,n,i,s){let r=(e-t)/(s-t);for(let a=0;a<8;a++){let o=Eh(r,t,n,i,s)-e;if(Math.abs(o)<0.0000000001)break;let l=wd(r,t,n,i,s);if(Math.abs(l)<0.0000000001)break;r=Math.max(0,Math.min(1,r-o/l))}return r}class nn{constructor(e,t,n,i){if(e===void 0)throw Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Di(t,this.TimeBufferType),this.values=Di(n,this.ValueBufferType),this.setInterpolation(i||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:Di(e.times,Array),values:Di(e.values,Array)};let i=e.getInterpolation();if(i!==e.DefaultInterpolation)n.interpolation=i;if(Qs(e.settings))n.settings={inTangents:Di(e.settings.inTangents,Array),outTangents:Di(e.settings.outTangents,Array)}}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new Ro(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new Ao(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new To(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Co(this.times,this.values,this.getValueSize(),e);if(this.settings)t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents;return t}setInterpolation(e){let t;switch(e){case 2300:t=this.InterpolantFactoryMethodDiscrete;break;case 2301:t=this.InterpolantFactoryMethodLinear;break;case 2302:t=this.InterpolantFactoryMethodSmooth;break;case 2303:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw Error(n);return Le("KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return 2300;case this.InterpolantFactoryMethodLinear:return 2301;case this.InterpolantFactoryMethodSmooth:return 2302;case this.InterpolantFactoryMethodBezier:return 2303}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]+=e;if(Qs(this.settings))gc(this.settings.inTangents,e),gc(this.settings.outTangents,e)}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]*=e;if(Qs(this.settings))_c(this.settings.inTangents,e),_c(this.settings.outTangents,e)}return this}trim(e,t){let n=this.times,i=n.length,s=0,r=i-1;while(s!==i&&n[s]<e)++s;while(r!==-1&&n[r]>t)--r;if(++r,s!==0||r!==i){if(s>=r)r=Math.max(r,1),s=r-1;let a=this.getValueSize();this.times=n.slice(s,r),this.values=this.values.slice(s*a,r*a)}return this}validate(){let e=!0,t=this.getValueSize();if(t-Math.floor(t)!==0)Pe("KeyframeTrack: Invalid value size in track.",this),e=!1;let n=this.times,i=this.values,s=n.length;if(s===0)Pe("KeyframeTrack: Track is empty.",this),e=!1;let r=null;for(let a=0;a!==s;a++){let o=n[a];if(typeof o==="number"&&isNaN(o)){Pe("KeyframeTrack: Time is not a valid number.",this,a,o),e=!1;break}if(r!==null&&r>o){Pe("KeyframeTrack: Out of order keys.",this,a,o,r),e=!1;break}r=o}if(i!==void 0){if(zu(i))for(let a=0,o=i.length;a!==o;++a){let l=i[a];if(isNaN(l)){Pe("KeyframeTrack: Value is not a valid number.",this,a,l),e=!1;break}}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),i=this.getInterpolation()===2302,s=e.length-1,r=1;for(let a=1;a<s;++a){let o=!1,l=e[a],c=e[a+1];if(l!==c&&(a!==1||l!==e[0]))if(!i){let h=a*n,u=h-n,d=h+n;for(let m=0;m!==n;++m){let v=t[h+m];if(v!==t[u+m]||v!==t[d+m]){o=!0;break}}}else o=!0;if(o){if(a!==r){e[r]=e[a];let h=a*n,u=r*n;for(let d=0;d!==n;++d)t[u+d]=t[h+d]}++r}}if(s>0){e[r]=e[s];for(let a=s*n,o=r*n,l=0;l!==n;++l)t[o+l]=t[a+l];++r}if(r!==e.length)this.times=e.slice(0,r),this.values=t.slice(0,r*n);else this.times=e,this.values=t;return this}clone(){let e=this.times.slice(),t=this.values.slice(),i=new this.constructor(this.name,e,t);if(i.createInterpolant=this.createInterpolant,Qs(this.settings))i.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()};return i}}function gc(e,t){for(let n=0,i=e.length;n!==i;n+=2)e[n]+=t}function _c(e,t){for(let n=0,i=e.length;n!==i;n+=2)e[n]*=t}nn.prototype.ValueTypeName="";nn.prototype.TimeBufferType=Float32Array;nn.prototype.ValueBufferType=Float32Array;nn.prototype.DefaultInterpolation=2301;class xi extends nn{constructor(e,t,n){super(e,t,n)}}xi.prototype.ValueTypeName="bool";xi.prototype.ValueBufferType=Array;xi.prototype.DefaultInterpolation=2300;xi.prototype.InterpolantFactoryMethodLinear=void 0;xi.prototype.InterpolantFactoryMethodSmooth=void 0;class Po extends nn{constructor(e,t,n,i){super(e,t,n,i)}}Po.prototype.ValueTypeName="color";class Lo extends nn{constructor(e,t,n,i){super(e,t,n,i)}}Lo.prototype.ValueTypeName="number";class Io extends _i{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=(n-t)/(i-t),l=e*a;for(let c=l+a;l!==c;l+=4)Ht.slerpFlat(s,0,r,l-a,r,l,o);return s}}class Er extends nn{constructor(e,t,n,i){super(e,t,n,i)}InterpolantFactoryMethodLinear(e){return new Io(this.times,this.values,this.getValueSize(),e)}}Er.prototype.ValueTypeName="quaternion";Er.prototype.InterpolantFactoryMethodSmooth=void 0;class vi extends nn{constructor(e,t,n){super(e,t,n)}}vi.prototype.ValueTypeName="string";vi.prototype.ValueBufferType=Array;vi.prototype.DefaultInterpolation=2300;vi.prototype.InterpolantFactoryMethodLinear=void 0;vi.prototype.InterpolantFactoryMethodSmooth=void 0;class Do extends nn{constructor(e,t,n,i){super(e,t,n,i)}}Do.prototype.ValueTypeName="vector";var ir={enabled:!1,files:{},add:function(e,t){if(this.enabled===!1)return;if(xc(e))return;this.files[e]=t},get:function(e){if(this.enabled===!1)return;if(xc(e))return;return this.files[e]},remove:function(e){delete this.files[e]},clear:function(){this.files={}}};function xc(e){try{let t=e.slice(e.indexOf(":")+1);return new URL(t).protocol==="blob:"}catch(t){return!1}}class No{constructor(e,t,n){let i=this,s=!1,r=0,a=0,o=void 0,l=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(c){if(a++,s===!1){if(i.onStart!==void 0)i.onStart(c,r,a)}s=!0},this.itemEnd=function(c){if(r++,i.onProgress!==void 0)i.onProgress(c,r,a);if(r===a){if(s=!1,i.onLoad!==void 0)i.onLoad()}},this.itemError=function(c){if(i.onError!==void 0)i.onError(c)},this.resolveURL=function(c){if(c=c.normalize("NFC"),o)return o(c);return c},this.setURLModifier=function(c){return o=c,this},this.addHandler=function(c,h){return l.push(c,h),this},this.removeHandler=function(c){let h=l.indexOf(c);if(h!==-1)l.splice(h,2);return this},this.getHandler=function(c){for(let h=0,u=l.length;h<u;h+=2){let d=l[h],m=l[h+1];if(d.global)d.lastIndex=0;if(d.test(c))return m}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){if(!this._abortController)this._abortController=new AbortController;return this._abortController}}var Th=new No;class vs{constructor(e){if(this.manager=e!==void 0?e:Th,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(i,s){n.load(e,i,t,s)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}setPriority(e){return this.priority=e,this}setCache(e){return this.cache=e,this}abort(){return this}}vs.DEFAULT_MATERIAL_NAME="__DEFAULT";var Ni=new WeakMap;class Uo extends vs{constructor(e){super(e)}load(e,t,n,i){if(this.path!==void 0)e=this.path+e;e=this.manager.resolveURL(e);let s=this,r=ir.get(`image:${e}`);if(r!==void 0){if(r.complete===!0)s.manager.itemStart(e),setTimeout(function(){if(t)t(r);s.manager.itemEnd(e)},0);else{let h=Ni.get(r);if(h===void 0)h=[],Ni.set(r,h);h.push({onLoad:t,onError:i})}return r}let a=Bi("img");function o(){if(c(),t)t(this);let h=Ni.get(this)||[];for(let u=0;u<h.length;u++){let d=h[u];if(d.onLoad)d.onLoad(this)}Ni.delete(this),s.manager.itemEnd(e)}function l(h){if(c(),i)i(h);ir.remove(`image:${e}`);let u=Ni.get(this)||[];for(let d=0;d<u.length;d++){let m=u[d];if(m.onError)m.onError(h)}Ni.delete(this),s.manager.itemError(e),s.manager.itemEnd(e)}function c(){a.removeEventListener("load",o,!1),a.removeEventListener("error",l,!1)}if(a.addEventListener("load",o,!1),a.addEventListener("error",l,!1),e.slice(0,5)!=="data:"){if(this.crossOrigin!==void 0)a.crossOrigin=this.crossOrigin}return ir.add(`image:${e}`,a),s.manager.itemStart(e),a.fetchPriority=this.priority,a.src=e,a}}class Tr extends vs{constructor(e){super(e)}load(e,t,n,i){let s=new Mt,r=new Uo(this.manager);return r.setPriority(this.priority),r.setCache(this.cache),r.setCrossOrigin(this.crossOrigin),r.setPath(this.path),r.load(e,function(a){if(s.image=a,s.needsUpdate=!0,t!==void 0)t(s)},n,i),s}}class Fo extends Yt{static registerNode(e){this.prototype._lightNode=e}constructor(e,t=1){super();this.isLight=!0,this.type="Light",this.color=new Fe(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}}var ha=new ct,vc=new D,yc=new D;class Oo{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Ae(512,512),this.mapType=1009,this.map=null,this.mapPass=null,this.matrix=new ct,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new si,this._frameExtents=new Ae(1,1),this._viewportCount=1,this._viewports=[new it(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;vc.setFromMatrixPosition(e.matrixWorld),t.position.copy(vc),yc.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(yc),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,i){ha.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(ha,e.coordinateSystem,e.reversedDepth);let s=this._frameExtents,r=i?i.z/s.x:1,a=i?i.w/s.y:1,o=i?i.x/s.x:0,l=i?i.y/s.y:0;if(e.coordinateSystem===2001||e.reversedDepth)t.set(0.5*r,0,0,0.5*r+o,0,0.5*a,0,0.5*a+l,0,0,1,0,0,0,0,1);else t.set(0.5*r,0,0,0.5*r+o,0,0.5*a,0,0.5*a+l,0,0,0.5,0.5,0,0,0,1);t.multiply(ha)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){if(this.map)this.map.dispose();if(this.mapPass)this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.mapType=e.mapType,this.biasNode=e.biasNode,this.filterNode=e.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.autoUpdate=this.autoUpdate,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.mapType=this.mapType,e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}}var er=new D,tr=new Ht,vn=new D;class Ar extends Yt{constructor(){super();this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new ct,this.projectionMatrix=new ct,this.projectionMatrixInverse=new ct,this.coordinateSystem=2000,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){if(super.updateMatrixWorld(e),this.matrixWorld.decompose(er,tr,vn),vn.x===1&&vn.y===1&&vn.z===1)this.matrixWorldInverse.copy(this.matrixWorld).invert();else this.matrixWorldInverse.compose(er,tr,vn.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){let i=super.updateWorldMatrix(e,t,n);if(this.matrixWorld.decompose(er,tr,vn),vn.x===1&&vn.y===1&&vn.z===1)this.matrixWorldInverse.copy(this.matrixWorld).invert();else this.matrixWorldInverse.compose(er,tr,vn.set(1,1,1)).invert();return i}clone(){return new this.constructor().copy(this)}}var Hn=new D,bc=new Ae,Sc=new Ae;class kt extends Ar{constructor(e=50,t=1,n=0.1,i=2000){super();this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=i,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=0.5*this.getFilmHeight()/e;this.fov=zi*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(as*0.5*this.fov);return 0.5*this.getFilmHeight()/e}getEffectiveFOV(){return zi*2*Math.atan(Math.tan(as*0.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Hn.set(-1,-1,0.5).applyMatrix4(this.projectionMatrixInverse),t.set(Hn.x,Hn.y).multiplyScalar(-e/Hn.z),Hn.set(1,1,0.5).applyMatrix4(this.projectionMatrixInverse),n.set(Hn.x,Hn.y).multiplyScalar(-e/Hn.z)}getViewSize(e,t){return this.getViewBounds(e,bc,Sc),t.subVectors(Sc,bc)}setViewOffset(e,t,n,i,s,r){if(this.aspect=e/t,this.view===null)this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1};this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=s,this.view.height=r,this.updateProjectionMatrix()}clearViewOffset(){if(this.view!==null)this.view.enabled=!1;this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(as*0.5*this.fov)/this.zoom,n=2*t,i=this.aspect*n,s=-0.5*i,r=this.view;if(this.view!==null&&this.view.enabled){let{fullWidth:o,fullHeight:l}=r;s+=r.offsetX*i/o,t-=r.offsetY*n/l,i*=r.width/o,n*=r.height/l}let a=this.filmOffset;if(a!==0)s+=e*a/this.getFilmWidth();this.projectionMatrix.makePerspective(s,s+i,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);if(t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null)t.object.view=Object.assign({},this.view);return t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}}class Rr extends Ar{constructor(e=-1,t=1,n=1,i=-1,s=0.1,r=2000){super();this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=i,this.near=s,this.far=r,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,i,s,r){if(this.view===null)this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1};this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=s,this.view.height=r,this.updateProjectionMatrix()}clearViewOffset(){if(this.view!==null)this.view.enabled=!1;this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,i=(this.top+this.bottom)/2,s=n-e,r=n+e,a=i+t,o=i-t;if(this.view!==null&&this.view.enabled){let l=(this.right-this.left)/this.view.fullWidth/this.zoom,c=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=l*this.view.offsetX,r=s+l*this.view.width,a-=c*this.view.offsetY,o=a-c*this.view.height}this.projectionMatrix.makeOrthographic(s,r,a,o,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);if(t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null)t.object.view=Object.assign({},this.view);return t}}class Ah extends Oo{constructor(){super(new Rr(-5,5,5,-5,0.5,500));this.isDirectionalLightShadow=!0}}class Zi extends Fo{constructor(e,t){super(e,t);this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Yt.DEFAULT_UP),this.updateMatrix(),this.target=new Yt,this.shadow=new Ah}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}}var Ui=-90,Fi=1;class ys extends Yt{constructor(e,t,n){super();this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let i=new kt(Ui,Fi,e,t);i.layers=this.layers,this.add(i);let s=new kt(Ui,Fi,e,t);s.layers=this.layers,this.add(s);let r=new kt(Ui,Fi,e,t);r.layers=this.layers,this.add(r);let a=new kt(Ui,Fi,e,t);a.layers=this.layers,this.add(a);let o=new kt(Ui,Fi,e,t);o.layers=this.layers,this.add(o);let l=new kt(Ui,Fi,e,t);l.layers=this.layers,this.add(l)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,i,s,r,a,o]=t;for(let l of t)this.remove(l);if(e===2000)n.up.set(0,1,0),n.lookAt(1,0,0),i.up.set(0,1,0),i.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),r.up.set(0,0,1),r.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),o.up.set(0,1,0),o.lookAt(0,0,-1);else if(e===2001)n.up.set(0,-1,0),n.lookAt(-1,0,0),i.up.set(0,-1,0),i.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),r.up.set(0,0,-1),r.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),o.up.set(0,-1,0),o.lookAt(0,0,-1);else throw Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let l of t)this.add(l),l.updateMatrixWorld()}update(e,t){if(this.parent===null)this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:i}=this;if(this.coordinateSystem!==e.coordinateSystem)this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem();let[s,r,a,o,l,c]=this.children,h=e.getRenderTarget(),u=e.getActiveCubeFace(),d=e.getActiveMipmapLevel(),m=e.xr.enabled;e.xr.enabled=!1;let v=n.texture.mipmapsAutoUpdate;n.texture.mipmapsAutoUpdate=!1;let S=!1;if(e.isWebGLRenderer===!0)S=e.state.buffers.depth.getReversed();else S=e.reversedDepthBuffer;if(e.setRenderTarget(n,0,i),S&&e.autoClear===!1)e.clearDepth();if(e.render(t,s),e.setRenderTarget(n,1,i),S&&e.autoClear===!1)e.clearDepth();if(e.render(t,r),e.setRenderTarget(n,2,i),S&&e.autoClear===!1)e.clearDepth();if(e.render(t,a),e.setRenderTarget(n,3,i),S&&e.autoClear===!1)e.clearDepth();if(e.render(t,o),e.setRenderTarget(n,4,i),S&&e.autoClear===!1)e.clearDepth();if(e.render(t,l),n.texture.mipmapsAutoUpdate=v,e.setRenderTarget(n,5,i),S&&e.autoClear===!1)e.clearDepth();e.render(t,c),e.setRenderTarget(h,u,d),e.xr.enabled=m,n.texture.needsPMREMUpdate=!0}}class Bo extends kt{constructor(e=[]){super();this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e,this.perCameraFrustumCulled=!1}}var ko="\\[\\]\\.:\\/",Td=new RegExp("["+ko+"]","g"),zo="[^"+ko+"]",Ad="[^"+ko.replace("\\.","")+"]",Rd=/((?:WC+[\/:])*)/.source.replace("WC",zo),Cd=/(WCOD+)?/.source.replace("WCOD",Ad),Pd=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",zo),Ld=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",zo),Id=new RegExp("^"+Rd+Cd+Pd+Ld+"$"),Dd=["material","materials","bones","map"],nr=["__proto__","constructor","prototype"];class Rh{constructor(e,t,n){let i=n||et.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,i)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,i=this._bindings[n];if(i!==void 0)i.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let i=this._targetGroup.nCachedObjects_,s=n.length;i!==s;++i)n[i].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}}class et{constructor(e,t,n){this.path=t,this.parsedPath=n||et.parseTrackName(t),this.node=et.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){if(!(e&&e.isAnimationObjectGroup))return new et(e,t,n);else return new et.Composite(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Td,"")}static parseTrackName(e){let t=Id.exec(e);if(t===null)throw Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},i=n.nodeName&&n.nodeName.lastIndexOf(".");if(i!==void 0&&i!==-1){let s=n.nodeName.substring(i+1);if(Dd.indexOf(s)!==-1)n.nodeName=n.nodeName.substring(0,i),n.objectName=s}if(n.propertyName===null||n.propertyName.length===0)throw Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(s){for(let r=0;r<s.length;r++){let a=s[r];if(a.name===t||a.uuid===t)return a;let o=n(a.children);if(o)return o}return null},i=n(e.children);if(i)return i}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)e[t++]=n[i]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)n[i]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)n[i]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,s=n.length;i!==s;++i)n[i]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,{objectName:n,propertyName:i,propertyIndex:s}=t;if(!e)e=et.findNode(this.rootNode,t.nodeName),this.node=e;if(this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){Le("PropertyBinding: No target node found for track: "+this.path+".");return}if(nr.includes(n)||nr.includes(t.objectIndex)||nr.includes(i)||nr.includes(s)){Pe("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(n){let l=t.objectIndex;switch(n){case"materials":if(!e.material){Pe("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){Pe("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){Pe("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let c=0;c<e.length;c++)if(e[c].name===l){l=c;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){Pe("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){Pe("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){Pe("PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(l!==void 0){if(e[l]===void 0){Pe("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[l]}}let r=e[i];if(r===void 0){let l=t.nodeName;Pe("PropertyBinding: Trying to update property for track: "+l+"."+i+" but it wasn't found.",e);return}let a=this.Versioning.None;if(this.targetObject=e,e.isMaterial===!0)a=this.Versioning.NeedsUpdate;else if(e.isObject3D===!0)a=this.Versioning.MatrixWorldNeedsUpdate;let o=this.BindingType.Direct;if(s!==void 0){if(i==="morphTargetInfluences"){if(!e.geometry){Pe("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){Pe("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}if(e.morphTargetDictionary[s]!==void 0)s=e.morphTargetDictionary[s]}if(r[s]===void 0){Pe("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",e);return}o=this.BindingType.ArrayElement,this.resolvedProperty=r,this.propertyIndex=s}else if(r.fromArray!==void 0&&r.toArray!==void 0)o=this.BindingType.HasFromToArray,this.resolvedProperty=r;else if(Array.isArray(r))o=this.BindingType.EntireArray,this.resolvedProperty=r;else this.propertyName=i;this.getValue=this.GetterByBindingType[o],this.setValue=this.SetterByBindingTypeAndVersioning[o][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}}et.Composite=Rh;et.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};et.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};et.prototype.GetterByBindingType=[et.prototype._getValue_direct,et.prototype._getValue_array,et.prototype._getValue_arrayElement,et.prototype._getValue_toArray];et.prototype.SetterByBindingTypeAndVersioning=[[et.prototype._setValue_direct,et.prototype._setValue_direct_setNeedsUpdate,et.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[et.prototype._setValue_array,et.prototype._setValue_array_setNeedsUpdate,et.prototype._setValue_array_setMatrixWorldNeedsUpdate],[et.prototype._setValue_arrayElement,et.prototype._setValue_arrayElement_setNeedsUpdate,et.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[et.prototype._setValue_fromArray,et.prototype._setValue_fromArray_setNeedsUpdate,et.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var N_=new Float32Array(1);class Fn{constructor(e=1,t=0,n=0){this.radius=e,this.phi=t,this.theta=n}set(e,t,n){return this.radius=e,this.phi=t,this.theta=n,this}copy(e){return this.radius=e.radius,this.phi=e.phi,this.theta=e.theta,this}makeSafe(){return this.phi=ke(this.phi,0.000001,Math.PI-0.000001),this}setFromVector3(e){return this.setFromCartesianCoords(e.x,e.y,e.z)}setFromCartesianCoords(e,t,n){if(this.radius=Math.sqrt(e*e+t*t+n*n),this.radius===0)this.theta=0,this.phi=0;else this.theta=Math.atan2(e,n),this.phi=Math.acos(ke(t/this.radius,-1,1));return this}clone(){return new this.constructor().copy(this)}}class Ch{static{this.prototype.isMatrix2=!0}constructor(e,t,n,i){if(this.elements=[1,0,0,1],e!==void 0)this.set(e,t,n,i)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,i){let s=this.elements;return s[0]=e,s[2]=t,s[1]=n,s[3]=i,this}}class Cr extends Sn{constructor(e,t=null){super();this.object=e,this.domElement=t,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(e){if(this.domElement!==null)this.disconnect();this.domElement=e}disconnect(){}dispose(){}update(){}}function Ho(e,t,n,i){let s=Nd(i);switch(n){case 1021:return e*t;case 1028:return e*t/s.components*s.byteLength;case 1029:return e*t/s.components*s.byteLength;case 1030:return e*t*2/s.components*s.byteLength;case 1031:return e*t*2/s.components*s.byteLength;case 1022:return e*t*3/s.components*s.byteLength;case 1023:return e*t*4/s.components*s.byteLength;case 1033:return e*t*4/s.components*s.byteLength;case 33776:case 33777:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case 33778:case 33779:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case 35841:case 35843:return Math.max(e,16)*Math.max(t,8)/4;case 35840:case 35842:return Math.max(e,8)*Math.max(t,8)/2;case 36196:case 37492:case 37488:case 37489:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case 37496:case 37490:case 37491:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case 37808:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case 37809:return Math.floor((e+4)/5)*Math.floor((t+3)/4)*16;case 37810:return Math.floor((e+4)/5)*Math.floor((t+4)/5)*16;case 37811:return Math.floor((e+5)/6)*Math.floor((t+4)/5)*16;case 37812:return Math.floor((e+5)/6)*Math.floor((t+5)/6)*16;case 37813:return Math.floor((e+7)/8)*Math.floor((t+4)/5)*16;case 37814:return Math.floor((e+7)/8)*Math.floor((t+5)/6)*16;case 37815:return Math.floor((e+7)/8)*Math.floor((t+7)/8)*16;case 37816:return Math.floor((e+9)/10)*Math.floor((t+4)/5)*16;case 37817:return Math.floor((e+9)/10)*Math.floor((t+5)/6)*16;case 37818:return Math.floor((e+9)/10)*Math.floor((t+7)/8)*16;case 37819:return Math.floor((e+9)/10)*Math.floor((t+9)/10)*16;case 37820:return Math.floor((e+11)/12)*Math.floor((t+9)/10)*16;case 37821:return Math.floor((e+11)/12)*Math.floor((t+11)/12)*16;case 36492:case 36494:case 36495:return Math.ceil(e/4)*Math.ceil(t/4)*16;case 36283:case 36284:return Math.ceil(e/4)*Math.ceil(t/4)*8;case 36285:case 36286:return Math.ceil(e/4)*Math.ceil(t/4)*16}throw Error(`Unable to determine texture byte length for ${n} format.`)}function Nd(e){switch(e){case 1009:case 1010:return{byteLength:1,components:1};case 1012:case 1011:case 1016:return{byteLength:2,components:1};case 1017:case 1018:return{byteLength:2,components:4};case 1014:case 1013:case 1015:return{byteLength:4,components:1};case 35902:case 35899:return{byteLength:4,components:3}}throw Error(`THREE.TextureUtils: Unknown texture type ${e}.`)}if(typeof __THREE_DEVTOOLS__<"u")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));if(typeof window<"u")if(window.__THREE__)Le("WARNING: Multiple instances of Three.js being imported.");else window.__THREE__="188";function Kh(){let e=null,t=!1,n=null,i=null;function s(r,a){i=e.requestAnimationFrame(s),n(r,a)}return{start:function(){if(t===!0)return;if(n===null)return;if(e===null)return;i=e.requestAnimationFrame(s),t=!0},stop:function(){if(e!==null)e.cancelAnimationFrame(i);t=!1},setAnimationLoop:function(r){n=r},setContext:function(r){e=r}}}function Ud(e){let t=new WeakMap;function n(l,c){let{array:h,usage:u}=l,d=h.byteLength,m=e.createBuffer();e.bindBuffer(c,m),e.bufferData(c,h,u),l.onUploadCallback();let v;if(h instanceof Float32Array)v=e.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)v=e.HALF_FLOAT;else if(h instanceof Uint16Array)v=e.UNSIGNED_SHORT;else if(h instanceof Int16Array)v=e.SHORT;else if(h instanceof Uint32Array)v=e.UNSIGNED_INT;else if(h instanceof Int32Array)v=e.INT;else if(h instanceof Int8Array)v=e.BYTE;else if(h instanceof Uint8Array)v=e.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)v=e.UNSIGNED_BYTE;else throw Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:m,type:v,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:d}}function i(l,c,h){let{array:u,updateRanges:d}=c;if(e.bindBuffer(h,l),d.length===0)e.bufferSubData(h,0,u);else{d.sort(s);let m=0;for(let v=1;v<d.length;v++){let S=d[m],p=d[v];if(p.start<=S.start+S.count+1)S.count=Math.max(S.count,p.start+p.count-S.start);else++m,d[m]=p}d.length=m+1;for(let v=0,S=d.length;v<S;v++){let p=d[v];e.bufferSubData(h,p.start*u.BYTES_PER_ELEMENT,u,p.start,p.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(l,c){return l.start-c.start}function r(l){if(l.isInterleavedBufferAttribute)l=l.data;return t.get(l)}function a(l){if(l.isInterleavedBufferAttribute)l=l.data;let c=t.get(l);if(c)e.deleteBuffer(c.buffer),t.delete(l)}function o(l,c){if(l.isInterleavedBufferAttribute)l=l.data;if(l.isGLBufferAttribute){let u=t.get(l);if(!u||u.version<l.version)t.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=t.get(l);if(h===void 0)t.set(l,n(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(h.buffer,l,c),h.version=l.version}}return{get:r,remove:a,update:o}}var Fd=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Od=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Bd=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,kd=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,zd=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Hd=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Gd=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,Vd=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Wd=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,Xd=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,qd=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Yd=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,$d=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Zd=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Jd=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,Kd=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,jd=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Qd=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,ef=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,tf=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,nf=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,sf=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,rf=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,af=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,of=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,lf=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,cf=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,hf=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,uf=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,df="gl_FragColor = linearToOutputTexel( gl_FragColor );",ff=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,pf=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,mf=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,gf=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,_f=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,xf=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,vf=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,yf=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,bf=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Sf=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Mf=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,wf=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Ef=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Tf=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Af=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,Rf=`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,Cf=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Pf=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Lf=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,If=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Df=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Nf=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,Uf=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Ff=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Of=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Bf=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,kf=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,zf=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Hf=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Gf=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Vf=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Wf=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Xf=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,qf=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Yf=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,$f=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Zf=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Jf=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Kf=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,jf=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Qf=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,ep=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,tp=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,np=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,ip=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,sp=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,rp=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,ap=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,op=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,lp=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,cp=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,hp=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,up=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,dp=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,fp=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,pp=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,mp=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,gp=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,_p=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,xp=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,vp=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,yp=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,bp=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Sp=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Mp=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,wp=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Ep=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,Tp=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Ap=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Rp=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Cp=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Pp=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Lp=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,Ip=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Dp=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`;var Np=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Up=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Fp=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Op=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Bp=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,kp=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,zp=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Hp=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Gp=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Vp=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Wp=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Xp=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,qp=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Yp=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,$p=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Zp=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Jp=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Kp=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,jp=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Qp=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,em=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,tm=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,nm=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,im=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,sm=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,rm=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,am=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,om=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,lm=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,cm=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,hm=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,um=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,dm=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,fm=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,pm=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,mm=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,ze={alphahash_fragment:Fd,alphahash_pars_fragment:Od,alphamap_fragment:Bd,alphamap_pars_fragment:kd,alphatest_fragment:zd,alphatest_pars_fragment:Hd,aomap_fragment:Gd,aomap_pars_fragment:Vd,batching_pars_vertex:Wd,batching_vertex:Xd,begin_vertex:qd,beginnormal_vertex:Yd,bsdfs:$d,iridescence_fragment:Zd,bumpmap_pars_fragment:Jd,clipping_planes_fragment:Kd,clipping_planes_pars_fragment:jd,clipping_planes_pars_vertex:Qd,clipping_planes_vertex:ef,color_fragment:tf,color_pars_fragment:nf,color_pars_vertex:sf,color_vertex:rf,common:af,defaultnormal_vertex:of,displacementmap_pars_vertex:lf,displacementmap_vertex:cf,emissivemap_fragment:hf,emissivemap_pars_fragment:uf,colorspace_fragment:df,colorspace_pars_fragment:ff,envmap_fragment:pf,envmap_common_pars_fragment:mf,envmap_pars_fragment:gf,envmap_pars_vertex:_f,envmap_physical_pars_fragment:Rf,envmap_vertex:xf,fog_vertex:vf,fog_pars_vertex:yf,fog_fragment:bf,fog_pars_fragment:Sf,gradientmap_pars_fragment:Mf,lightmap_pars_fragment:wf,lights_lambert_fragment:Ef,lights_lambert_pars_fragment:Tf,lights_pars_begin:Af,lights_toon_fragment:Cf,lights_toon_pars_fragment:Pf,lights_phong_fragment:Lf,lights_phong_pars_fragment:If,lights_physical_fragment:Df,lights_physical_pars_fragment:Nf,lights_fragment_begin:Uf,lights_fragment_maps:Ff,lights_fragment_end:Of,lightprobes_pars_fragment:Bf,logdepthbuf_fragment:kf,logdepthbuf_pars_fragment:zf,logdepthbuf_pars_vertex:Hf,logdepthbuf_vertex:Gf,map_fragment:Vf,map_pars_fragment:Wf,map_particle_fragment:Xf,map_particle_pars_fragment:qf,metalnessmap_fragment:Yf,metalnessmap_pars_fragment:$f,morphinstance_vertex:Zf,morphcolor_vertex:Jf,morphnormal_vertex:Kf,morphtarget_pars_vertex:jf,morphtarget_vertex:Qf,normal_fragment_begin:ep,normal_fragment_maps:tp,normal_pars_fragment:np,normal_pars_vertex:ip,normal_vertex:sp,normalmap_pars_fragment:rp,clearcoat_normal_fragment_begin:ap,clearcoat_normal_fragment_maps:op,clearcoat_pars_fragment:lp,iridescence_pars_fragment:cp,opaque_fragment:hp,packing:up,premultiplied_alpha_fragment:dp,project_vertex:fp,dithering_fragment:pp,dithering_pars_fragment:mp,roughnessmap_fragment:gp,roughnessmap_pars_fragment:_p,shadowmap_pars_fragment:xp,shadowmap_pars_vertex:vp,shadowmap_vertex:yp,shadowmask_pars_fragment:bp,skinbase_vertex:Sp,skinning_pars_vertex:Mp,skinning_vertex:wp,skinnormal_vertex:Ep,specularmap_fragment:Tp,specularmap_pars_fragment:Ap,tonemapping_fragment:Rp,tonemapping_pars_fragment:Cp,transmission_fragment:Pp,transmission_pars_fragment:Lp,uv_pars_fragment:Ip,uv_pars_vertex:Dp,uv_vertex:Np,worldpos_vertex:Up,background_vert:Fp,background_frag:Op,backgroundCube_vert:Bp,backgroundCube_frag:kp,cube_vert:zp,cube_frag:Hp,depth_vert:Gp,depth_frag:Vp,distance_vert:Wp,distance_frag:Xp,equirect_vert:qp,equirect_frag:Yp,linedashed_vert:$p,linedashed_frag:Zp,meshbasic_vert:Jp,meshbasic_frag:Kp,meshlambert_vert:jp,meshlambert_frag:Qp,meshmatcap_vert:em,meshmatcap_frag:tm,meshnormal_vert:nm,meshnormal_frag:im,meshphong_vert:sm,meshphong_frag:rm,meshphysical_vert:am,meshphysical_frag:om,meshtoon_vert:lm,meshtoon_frag:cm,points_vert:hm,points_frag:um,shadow_vert:dm,shadow_frag:fm,sprite_vert:pm,sprite_frag:mm};class Dr extends tn{constructor(e=1,t={}){super(e,e,t);this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},i=[n,n,n,n,n,n];this.texture=new yr(i),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},i=new Yi(5,5,5),s=new mn({name:"CubemapFromEquirect",uniforms:mi(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:Dt,blending:ai});s.uniforms.tEquirect.value=t;let r=new Nt(i,s),a=t.minFilter;if(t.minFilter===Wi)t.minFilter=zt;return new ys(1,10,this).update(e,r),t.minFilter=a,r.geometry.dispose(),r.material.dispose(),this}clear(e,t=!0,n=!0,i=!0){let s=e.getRenderTarget();for(let r=0;r<6;r++)e.setRenderTarget(this,r),e.clear(t,n,i);e.setRenderTarget(s)}}class Xo{constructor(e,t){this._renderer=e,this._name=t,this._cubeCamera=new ys(1,10,null),this._boxMesh=new Nt(new Yi(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(e,t){let n;if(e.mapping===oi||e.mapping===Wn){if(this._cubemapMaterial===null)this._cubemapMaterial=Lh(this._name);n=this._cubemapMaterial,n.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1}else{if(this._equirectMaterial===null)this._equirectMaterial=Ph(this._name);n=this._equirectMaterial}return n.uniforms.envMap.value=e,this.render(t,0,n),t}render(e,t,n){let i=this._boxMesh,s=this._cubeCamera;i.material=n,s.renderTarget=e,s.activeMipmapLevel=t;let r=e.width>>t;e.viewport.set(0,0,r,r),s.update(this._renderer,i),e.viewport.set(0,0,e.width,e.height)}compileCubemapShader(){if(this._cubemapMaterial===null)this._cubemapMaterial=Lh(this._name),this._compileMaterial(this._cubemapMaterial)}compileEquirectangularShader(){if(this._equirectMaterial===null)this._equirectMaterial=Ph(this._name),this._compileMaterial(this._equirectMaterial)}dispose(){if(this._cubemapMaterial!==null)this._cubemapMaterial.dispose();if(this._equirectMaterial!==null)this._equirectMaterial.dispose();this._boxMesh.geometry.dispose()}_compileMaterial(e){this._boxMesh.material=e,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}}function Ir(e,t,n){return new Dr(e,{minFilter:Wi,generateMipmaps:t,type:en,colorSpace:ao,depthBuffer:n})}function Ki(e,t,n){return new mn({name:e,uniforms:t,vertexShader:ze.cube_vert,fragmentShader:n,side:Dt,blending:ai,depthTest:!1,depthWrite:!1})}function Ph(e){return Ki(e+"EquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Lh(e){return Ki(e+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var gm=256,Ih=256,_m=512;class jh{constructor(e){this._cubeMapGenerator=new Xo(e,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(e,t,n=null){let i=t*9-1,s=(i<0?Math.max(i+1,0):Math.pow(2,i))/64,r=Math.min(Math.max(ds(6/s),16),gm),a=Math.min(2*r,Ih),o=2/a,l=2/r,c=Math.max(Math.sqrt(Math.max(s*s-l*l/3-o*o/6,0)),0.25*l);if(n!==null&&n.width!==r)n.dispose(),n=null;if(n===null)n=Ir(r,!1,!1),n.texture.minFilter=zt;let h=this._getSourceTarget(e);if(this._blurMaterial===null)this._blurMaterial=xm();let u=this._blurMaterial.uniforms;return u.envMap.value=h.texture,u.falloff.value=-0.5/(c*c),u.level.value=Math.log2(h.width/a),u.sourceSize.value=a,u.radius.value=r>16?Math.ceil(4*c/o):0,this._cubeMapGenerator.render(n,0,this._blurMaterial),n}dispose(){if(this._sourceTarget!==null)this._sourceTarget.dispose();if(this._blurMaterial!==null)this._blurMaterial.dispose();this._cubeMapGenerator.dispose()}_getSourceTarget(e){let t=e.image,i=e.mapping===oi||e.mapping===Wn?t[0].width||t[0].image.width:t.width/8,s=Math.min(Math.max(ds(i),Ih),_m);if(this._sourceTarget!==null&&this._sourceTarget.width!==s)this._sourceTarget.dispose(),this._sourceTarget=null;if(this._sourceTarget===null)this._sourceTarget=Ir(s,!0,!1);return this._cubeMapGenerator.fromTexture(e,this._sourceTarget),this._sourceTarget}}function xm(){return Ki("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`)}var ue={common:{diffuse:{value:new Fe(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ne},alphaMap:{value:null},alphaMapTransform:{value:new Ne},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ne}},envmap:{envMap:{value:null},envMapRotation:{value:new Ne},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:0.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ne}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ne}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ne},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ne},normalScale:{value:new Ae(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ne},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ne}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ne}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ne}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:0.00025},fogNear:{value:1},fogFar:{value:2000},fogColor:{value:new Fe(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new Fe(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ne},alphaTest:{value:0},uvTransform:{value:new Ne}},sprite:{diffuse:{value:new Fe(16777215)},opacity:{value:1},center:{value:new Ae(0.5,0.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ne},alphaMap:{value:null},alphaMapTransform:{value:new Ne},alphaTest:{value:0}}},En={basic:{uniforms:Ut([ue.common,ue.specularmap,ue.envmap,ue.aomap,ue.lightmap,ue.fog]),vertexShader:ze.meshbasic_vert,fragmentShader:ze.meshbasic_frag},lambert:{uniforms:Ut([ue.common,ue.specularmap,ue.envmap,ue.aomap,ue.lightmap,ue.emissivemap,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.fog,ue.lights,{emissive:{value:new Fe(0)},envMapIntensity:{value:1}}]),vertexShader:ze.meshlambert_vert,fragmentShader:ze.meshlambert_frag},phong:{uniforms:Ut([ue.common,ue.specularmap,ue.envmap,ue.aomap,ue.lightmap,ue.emissivemap,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.fog,ue.lights,{emissive:{value:new Fe(0)},specular:{value:new Fe(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:ze.meshphong_vert,fragmentShader:ze.meshphong_frag},standard:{uniforms:Ut([ue.common,ue.envmap,ue.aomap,ue.lightmap,ue.emissivemap,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.roughnessmap,ue.metalnessmap,ue.fog,ue.lights,{emissive:{value:new Fe(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:ze.meshphysical_vert,fragmentShader:ze.meshphysical_frag},toon:{uniforms:Ut([ue.common,ue.aomap,ue.lightmap,ue.emissivemap,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.gradientmap,ue.fog,ue.lights,{emissive:{value:new Fe(0)}}]),vertexShader:ze.meshtoon_vert,fragmentShader:ze.meshtoon_frag},matcap:{uniforms:Ut([ue.common,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.fog,{matcap:{value:null}}]),vertexShader:ze.meshmatcap_vert,fragmentShader:ze.meshmatcap_frag},points:{uniforms:Ut([ue.points,ue.fog]),vertexShader:ze.points_vert,fragmentShader:ze.points_frag},dashed:{uniforms:Ut([ue.common,ue.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:ze.linedashed_vert,fragmentShader:ze.linedashed_frag},depth:{uniforms:Ut([ue.common,ue.displacementmap]),vertexShader:ze.depth_vert,fragmentShader:ze.depth_frag},normal:{uniforms:Ut([ue.common,ue.bumpmap,ue.normalmap,ue.displacementmap,{opacity:{value:1}}]),vertexShader:ze.meshnormal_vert,fragmentShader:ze.meshnormal_frag},sprite:{uniforms:Ut([ue.sprite,ue.fog]),vertexShader:ze.sprite_vert,fragmentShader:ze.sprite_frag},background:{uniforms:{uvTransform:{value:new Ne},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:ze.background_vert,fragmentShader:ze.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ne}},vertexShader:ze.backgroundCube_vert,fragmentShader:ze.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:ze.cube_vert,fragmentShader:ze.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:ze.equirect_vert,fragmentShader:ze.equirect_frag},distance:{uniforms:Ut([ue.common,ue.displacementmap,{referencePosition:{value:new D},nearDistance:{value:1},farDistance:{value:1000}}]),vertexShader:ze.distance_vert,fragmentShader:ze.distance_frag},shadow:{uniforms:Ut([ue.lights,ue.fog,{color:{value:new Fe(0)},opacity:{value:1}}]),vertexShader:ze.shadow_vert,fragmentShader:ze.shadow_frag}};En.physical={uniforms:Ut([En.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ne},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ne},clearcoatNormalScale:{value:new Ae(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ne},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Ne},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ne},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ne},sheen:{value:0},sheenColor:{value:new Fe(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ne},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ne},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ne},transmissionSamplerSize:{value:new Ae},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ne},attenuationDistance:{value:0},attenuationColor:{value:new Fe(0)},specularColor:{value:new Fe(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ne},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ne},anisotropyVector:{value:new Ae},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ne}}]),vertexShader:ze.meshphysical_vert,fragmentShader:ze.meshphysical_frag};var Pr={r:0,b:0,g:0},vm=new ct,Qh=new Ne;Qh.set(-1,0,0,0,1,0,0,0,1);function ym(e,t,n,i,s,r){let a=new Fe(0),o=s===!0?0:1,l,c,h=null,u=0,d=null,m=new WeakMap,v=null;function S(T){let E=T.isScene===!0?T.background:null;if(E&&E.isTexture){let f=E.mapping;if((f===oi||f===Wn||f===li||f===hs)&&T.backgroundBlurriness>0&&E.isPMREMTexture===!1)E=p(T);else E=t.get(E)}return E}function p(T){let E=T.background,f=m.get(T);if(f===void 0)f={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){f.texture.removeEventListener("dispose",f.onTextureDispose),f.texture=null,f.renderTarget.dispose(),f.renderTarget=null}},m.set(T,f);let y=T.backgroundBlurriness;if(f.texture!==E||f.version!==E.pmremVersion||f.blurriness!==y){let C=E.image;if(!(C&&(E.isCubeTexture===!0?C.length===6&&C.includes(void 0)===!1:C.height>0)))return null;if(v===null)v=new jh(e);if(f.renderTarget=v.fromTexture(E,y,f.renderTarget),f.texture!==E){if(f.texture!==null)f.texture.removeEventListener("dispose",f.onTextureDispose);E.addEventListener("dispose",f.onTextureDispose),f.texture=E}f.version=E.pmremVersion,f.blurriness=y}return f.renderTarget.texture}function g(T){let E=!1,f=S(T);if(f===null)A(a,o);else if(f&&f.isColor)A(f,1),E=!0;let y=e.xr.getEnvironmentBlendMode();if(y==="additive")n.buffers.color.setClear(0,0,0,1,r);else if(y==="alpha-blend")n.buffers.color.setClear(0,0,0,0,r);if(e.autoClear||E)n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil)}function w(T,E){let f=S(E);if(f&&f.isCubeTexture){if(c===void 0)c=new Nt(new Yi(1,1,1),new mn({name:"BackgroundCubeMaterial",uniforms:mi(En.backgroundCube.uniforms),vertexShader:En.backgroundCube.vertexShader,fragmentShader:En.backgroundCube.fragmentShader,side:Dt,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(y,C,F){this.matrixWorld.copyPosition(F.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c);if(c.material.uniforms.envMap.value=f,c.material.uniforms.backgroundBlurriness.value=E.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=E.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(vm.makeRotationFromEuler(E.backgroundRotation)).transpose(),f.isRenderTargetTexture===!1)c.material.uniforms.backgroundRotation.value.premultiply(Qh);if(c.material.toneMapped=$e.getTransfer(f.colorSpace)!==st,h!==f||u!==f.version||d!==e.toneMapping)c.material.needsUpdate=!0,h=f,u=f.version,d=e.toneMapping;c.layers.enableAll(),T.unshift(c,c.geometry,c.material,0,0,null)}else if(f&&f.isTexture){if(l===void 0)l=new Nt(new pi(2,2),new mn({name:"BackgroundMaterial",uniforms:mi(En.background.uniforms),vertexShader:En.background.vertexShader,fragmentShader:En.background.fragmentShader,side:Gi,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l);if(l.material.uniforms.t2D.value=f,l.material.uniforms.backgroundIntensity.value=E.backgroundIntensity,l.material.toneMapped=$e.getTransfer(f.colorSpace)!==st,f.matrixAutoUpdate===!0)f.updateMatrix();if(l.material.uniforms.uvTransform.value.copy(f.matrix),h!==f||u!==f.version||d!==e.toneMapping)l.material.needsUpdate=!0,h=f,u=f.version,d=e.toneMapping;l.layers.enableAll(),T.unshift(l,l.geometry,l.material,0,0,null)}}function A(T,E){T.getRGB(Pr,So(e)),n.buffers.color.setClear(Pr.r,Pr.g,Pr.b,E,r)}function M(){if(c!==void 0)c.geometry.dispose(),c.material.dispose(),c=void 0;if(l!==void 0)l.geometry.dispose(),l.material.dispose(),l=void 0;if(m=new WeakMap,v!==null)v.dispose(),v=null}return{getClearColor:function(){return a},setClearColor:function(T,E=1){a.set(T),o=E,A(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(T){o=T,A(a,o)},render:g,addToRenderList:w,dispose:M}}function bm(e,t){let n=e.getParameter(e.MAX_VERTEX_ATTRIBS),i={},s=d(null),r=s,a=!1;function o(L,H,N,U,q){let Q=!1,k=u(L,U,N,H);if(r!==k)r=k,c(r.object);if(Q=m(L,U,N,q),Q)v(L,U,N,q);if(q!==null)t.update(q,e.ELEMENT_ARRAY_BUFFER);if(Q||a){if(a=!1,M(L,H,N,U),q!==null)e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,t.get(q).buffer)}}function l(){return e.createVertexArray()}function c(L){return e.bindVertexArray(L)}function h(L){return e.deleteVertexArray(L)}function u(L,H,N,U){let q=U.wireframe===!0,Q=i[H.id];if(Q===void 0)Q={},i[H.id]=Q;let k=L.isInstancedMesh===!0?L.id:0,te=Q[k];if(te===void 0)te={},Q[k]=te;let X=te[N.id];if(X===void 0)X={},te[N.id]=X;let j=X[q];if(j===void 0)j=d(l()),X[q]=j;return j}function d(L){let H=[],N=[],U=[];for(let q=0;q<n;q++)H[q]=0,N[q]=0,U[q]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:H,enabledAttributes:N,attributeDivisors:U,object:L,attributes:{},index:null}}function m(L,H,N,U){let q=r.attributes,Q=H.attributes,k=0,te=N.getAttributes();for(let X in te)if(te[X].location>=0){let Se=q[X],_e=Q[X];if(_e===void 0){if(X==="instanceMatrix"&&L.instanceMatrix)_e=L.instanceMatrix;if(X==="instanceColor"&&L.instanceColor)_e=L.instanceColor}if(Se===void 0)return!0;if(Se.attribute!==_e)return!0;if(_e&&Se.data!==_e.data)return!0;k++}if(r.attributesNum!==k)return!0;if(r.index!==U)return!0;return!1}function v(L,H,N,U){let q={},Q=H.attributes,k=0,te=N.getAttributes();for(let X in te)if(te[X].location>=0){let Se=Q[X];if(Se===void 0){if(X==="instanceMatrix"&&L.instanceMatrix)Se=L.instanceMatrix;if(X==="instanceColor"&&L.instanceColor)Se=L.instanceColor}let _e={};if(_e.attribute=Se,Se&&Se.data)_e.data=Se.data;q[X]=_e,k++}r.attributes=q,r.attributesNum=k,r.index=U}function S(){let L=r.newAttributes;for(let H=0,N=L.length;H<N;H++)L[H]=0}function p(L){g(L,0)}function g(L,H){let N=r.newAttributes,U=r.enabledAttributes,q=r.attributeDivisors;if(N[L]=1,U[L]===0)e.enableVertexAttribArray(L),U[L]=1;if(q[L]!==H)e.vertexAttribDivisor(L,H),q[L]=H}function w(){let L=r.newAttributes,H=r.enabledAttributes;for(let N=0,U=H.length;N<U;N++)if(H[N]!==L[N])e.disableVertexAttribArray(N),H[N]=0}function A(L,H,N,U,q,Q,k){if(k===!0)e.vertexAttribIPointer(L,H,N,q,Q);else e.vertexAttribPointer(L,H,N,U,q,Q)}function M(L,H,N,U){S();let q=U.attributes,Q=N.getAttributes(),k=H.defaultAttributeValues;for(let te in Q){let X=Q[te];if(X.location>=0){let j=q[te];if(j===void 0){if(te==="instanceMatrix"&&L.instanceMatrix)j=L.instanceMatrix;if(te==="instanceColor"&&L.instanceColor)j=L.instanceColor}if(j!==void 0){let Se=j.normalized,_e=j.itemSize,J=t.get(j);if(J===void 0)continue;let{buffer:ne,type:ye,bytesPerElement:Re}=J,Ce=ye===e.INT||ye===e.UNSIGNED_INT||j.gpuType===Ma;if(j.isInterleavedBufferAttribute){let be=j.data,Qe=be.isInterleavedBuffer===!0?be.stride:be.itemSize,We=j.offset;if(be.isInstancedInterleavedBuffer||be.isInstancedBufferAttribute){for(let Oe=0;Oe<X.locationSize;Oe++)g(X.location+Oe,be.meshPerAttribute);if(L.isInstancedMesh!==!0&&U._maxInstanceCount===void 0)U._maxInstanceCount=be.meshPerAttribute*be.count}else for(let Oe=0;Oe<X.locationSize;Oe++)p(X.location+Oe);e.bindBuffer(e.ARRAY_BUFFER,ne);for(let Oe=0;Oe<X.locationSize;Oe++)A(X.location+Oe,_e/X.locationSize,ye,Se,Qe*Re,(We+_e/X.locationSize*Oe)*Re,Ce)}else{if(j.isInstancedBufferAttribute){for(let be=0;be<X.locationSize;be++)g(X.location+be,j.meshPerAttribute);if(L.isInstancedMesh!==!0&&U._maxInstanceCount===void 0)U._maxInstanceCount=j.meshPerAttribute*j.count}else for(let be=0;be<X.locationSize;be++)p(X.location+be);e.bindBuffer(e.ARRAY_BUFFER,ne);for(let be=0;be<X.locationSize;be++)A(X.location+be,_e/X.locationSize,ye,Se,_e*Re,_e/X.locationSize*be*Re,Ce)}}else if(k!==void 0){let Se=k[te];if(Se!==void 0)switch(Se.length){case 2:e.vertexAttrib2fv(X.location,Se);break;case 3:e.vertexAttrib3fv(X.location,Se);break;case 4:e.vertexAttrib4fv(X.location,Se);break;default:e.vertexAttrib1fv(X.location,Se)}}}}w()}function T(){C();for(let L in i){let H=i[L];for(let N in H){let U=H[N];for(let q in U){let Q=U[q];for(let k in Q)h(Q[k].object),delete Q[k];delete U[q]}}delete i[L]}}function E(L){if(i[L.id]===void 0)return;let H=i[L.id];for(let N in H){let U=H[N];for(let q in U){let Q=U[q];for(let k in Q)h(Q[k].object),delete Q[k];delete U[q]}}delete i[L.id]}function f(L){for(let H in i){let N=i[H];for(let U in N){let q=N[U];if(q[L.id]===void 0)continue;let Q=q[L.id];for(let k in Q)h(Q[k].object),delete Q[k];delete q[L.id]}}}function y(L){for(let H in i){let N=i[H],U=L.isInstancedMesh===!0?L.id:0,q=N[U];if(q===void 0)continue;for(let Q in q){let k=q[Q];for(let te in k)h(k[te].object),delete k[te];delete q[Q]}if(delete N[U],Object.keys(N).length===0)delete i[H]}}function C(){if(F(),a=!0,r===s)return;r=s,c(r.object)}function F(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:C,resetDefaultState:F,dispose:T,releaseStatesOfGeometry:E,releaseStatesOfObject:y,releaseStatesOfProgram:f,initAttributes:S,enableAttribute:p,disableUnusedAttributes:w}}function Sm(e,t,n){let i;function s(l){i=l}function r(l,c){e.drawArrays(i,l,c),n.update(c,i,1)}function a(l,c,h){if(h===0)return;e.drawArraysInstanced(i,l,c,h),n.update(c,i,h)}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let d=0;for(let m=0;m<h;m++)d+=c[m];n.update(d,i,1)}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function Mm(e,t,n,i){let s;function r(){if(s!==void 0)return s;if(t.has("EXT_texture_filter_anisotropic")===!0){let f=t.get("EXT_texture_filter_anisotropic");s=e.getParameter(f.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(f){if(f!==pn&&i.convert(f)!==e.getParameter(e.IMPLEMENTATION_COLOR_READ_FORMAT))return!1;return!0}function o(f){let y=f===en&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));if(f!==fn&&f!==bn&&!y&&i.convert(f)!==e.getParameter(e.IMPLEMENTATION_COLOR_READ_TYPE))return!1;return!0}function l(f){if(f==="highp"){if(e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.HIGH_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.HIGH_FLOAT).precision>0)return"highp";f="mediump"}if(f==="mediump"){if(e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.MEDIUM_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.MEDIUM_FLOAT).precision>0)return"mediump"}return"lowp"}let c=n.precision!==void 0?n.precision:"highp",h=l(c);if(h!==c)Le("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h;let u=n.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),d=n.logarithmicDepthBuffer===!0&&u===!1;if(n.reversedDepthBuffer===!0&&u===!1)Le("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.");if(n.logarithmicDepthBuffer===!0&&u===!0)Le("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let m=e.getParameter(e.MAX_TEXTURE_IMAGE_UNITS),v=e.getParameter(e.MAX_VERTEX_TEXTURE_IMAGE_UNITS),S=e.getParameter(e.MAX_TEXTURE_SIZE),p=e.getParameter(e.MAX_CUBE_MAP_TEXTURE_SIZE),g=e.getParameter(e.MAX_VERTEX_ATTRIBS),w=e.getParameter(e.MAX_VERTEX_UNIFORM_VECTORS),A=e.getParameter(e.MAX_VARYING_VECTORS),M=e.getParameter(e.MAX_FRAGMENT_UNIFORM_VECTORS),T=e.getParameter(e.MAX_SAMPLES),E=e.getParameter(e.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:u,maxTextures:m,maxVertexTextures:v,maxTextureSize:S,maxCubemapSize:p,maxAttributes:g,maxVertexUniforms:w,maxVaryings:A,maxFragmentUniforms:M,maxSamples:T,samples:E}}function wm(e){let t=this,n=null,i=0,s=!1,r=!1,a=new jt,o=new Ne,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){let m=u.length!==0||d||i!==0||s;return s=d,i=u.length,m},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){n=h(u,d,0)},this.setState=function(u,d,m){let{clippingPlanes:v,clipIntersection:S,clipShadows:p}=u,g=e.get(u);if(!s||v===null||v.length===0||r&&!p)if(r)h(null);else c();else{let w=r?0:i,A=w*4,M=g.clippingState||null;l.value=M,M=h(v,d,A,m);for(let T=0;T!==A;++T)M[T]=n[T];g.clippingState=M,this.numIntersection=S?this.numPlanes:0,this.numPlanes+=w}};function c(){if(l.value!==n)l.value=n,l.needsUpdate=i>0;t.numPlanes=i,t.numIntersection=0}function h(u,d,m,v){let S=u!==null?u.length:0,p=null;if(S!==0){if(p=l.value,v!==!0||p===null){let g=m+S*4,w=d.matrixWorldInverse;if(o.getNormalMatrix(w),p===null||p.length<g)p=new Float32Array(g);for(let A=0,M=m;A!==S;++A,M+=4)a.copy(u[A]).applyMatrix4(w,o),a.normal.toArray(p,M),p[M+3]=a.constant}l.value=p,l.needsUpdate=!0}return t.numPlanes=S,t.numIntersection=0,p}}var Dh=256,Em=3,Tm=20,eu=256,tu=16,Am=3,Rm=new D,Cm=new Fe;class Ji{constructor(e){this._renderer=e,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new Xo(e,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(e,t=0,n=0.1,i=100,s={}){let{size:r=256,position:a=Rm}=s,o=this._renderer;this._setSize(r);let l=this._allocateTarget(),c=this._getSourceTarget(!0);if(t>0)c.texture.mipmapsAutoUpdate=!1;let{autoClear:h,autoClearColor:u,autoClearDepth:d,autoClearStencil:m}=o,v=e.background;if(o.autoClear=!0,o.autoClearColor=!0,o.autoClearDepth=!0,o.autoClearStencil=!0,v===null)e.background=o.getClearColor(Cm);let S=new ys(n,i,c);if(S.position.copy(a),S.update(o,e),o.autoClear=h,o.autoClearColor=u,o.autoClearDepth=d,o.autoClearStencil=m,e.background=v,t>0)c.texture.mipmapsAutoUpdate=!0,this._blur(l,t);return this._applyPMREM(l),l}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){if(this._sourceTarget!==null)this._sourceTarget.dispose();if(this._blurMaterial!==null)this._blurMaterial.dispose();if(this._ggxMaterial!==null)this._ggxMaterial.dispose();if(this._integrationMaterial!==null)this._integrationMaterial.dispose();this._cubeMapGenerator.dispose()}static lodToRoughness(e,t){return t>0?1-Math.sqrt(1-e/t):0}_setSize(e){this._cubeSize=Math.max(Dh,ds(e))}_fromTexture(e,t){if(e.mapping===oi||e.mapping===Wn)this._setSize(e.image.length===0?Dh:e.image[0].width||e.image[0].image.width);else this._setSize(e.image.width/4);let n=t||this._allocateTarget();return this._cubeMapGenerator.fromTexture(e,this._getSourceTarget()),this._applyPMREM(n),n}_allocateTarget(){let e=this._cubeSize,t=Ir(e,!1,!1),n=Math.log2(e)-Em;for(let i=0;i<=n;i++)t.texture.mipmaps.push({width:e>>i,height:e>>i});return t.texture.name="PMREM",t.texture.isPMREMTexture=!0,t}_getSourceTarget(e=!1){let t=this._cubeSize,n=this._sourceTarget;if(n===null||n.width!==t||e&&n.depthBuffer===!1){if(n!==null)n.dispose();this._sourceTarget=Ir(t,!0,e)}return this._sourceTarget}_applyPMREM(e){if(this._ggxMaterial===null)this._ggxMaterial=Pm(),this._integrationMaterial=Lm();let t=this._cubeSize,n=e.texture.mipmaps.length-1,i=this._ggxMaterial.uniforms;i.envMap.value=this._sourceTarget.texture;let s=this._integrationMaterial.uniforms;s.envMap.value=this._sourceTarget.texture,s.sourceLod.value=Math.log2(t/tu);for(let r=0;r<=n;r++){let a=Ji.lodToRoughness(r,n);if(r>n-Am)s.roughness.value=a,this._cubeMapGenerator.render(e,r,this._integrationMaterial);else{let o=a>0?Math.log2(t)+0.5*Math.log2(6/(eu*Math.pow(a,4)))+0.5:0;i.roughness.value=a,i.lodBias.value=o,this._cubeMapGenerator.render(e,r,this._ggxMaterial)}}}_blur(e,t){if(this._blurMaterial===null)this._blurMaterial=Im();let n=this._blurMaterial,i=n.uniforms,s=this._sourceTarget;i.sigma.value=Math.min(t,Math.PI)/Math.SQRT2,i.envMap.value=s.texture,this._cubeMapGenerator.render(e,0,n),i.envMap.value=e.texture,this._cubeMapGenerator.render(s,0,n)}}function Pm(){return Ki("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${eu}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function Lm(){return Ki("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:tu}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function Im(){return Ki("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${Tm}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function Dm(e){let t=new WeakMap,n=new WeakMap,i=null;function s(d,m=!1){if(d===null||d===void 0)return null;if(m)return a(d);return r(d)}function r(d){if(d&&d.isTexture){let m=d.mapping;if(m===li||m===hs)if(t.has(d)){let v=t.get(d).texture;return o(v,d.mapping)}else{let v=d.image;if(v&&v.height>0){let S=new Dr(v.height);return S.fromEquirectangularTexture(e,d),t.set(d,S),d.addEventListener("dispose",c),o(S.texture,d.mapping)}else return null}}return d}function a(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){let m=d.mapping,v=m===li||m===hs,S=m===oi||m===Wn;if(v||S){let p=n.get(d),g=p!==void 0?p.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==g){if(i===null)i=new Ji(e);return p=v?i.fromEquirectangular(d,p):i.fromCubemap(d,p),p.texture.pmremVersion=d.pmremVersion,n.set(d,p),p.texture}else if(p!==void 0)return p.texture;else{let w=d.image;if(v&&w&&w.height>0||S&&w&&l(w)){if(i===null)i=new Ji(e);return p=v?i.fromEquirectangular(d):i.fromCubemap(d),p.texture.pmremVersion=d.pmremVersion,n.set(d,p),d.addEventListener("dispose",h),p.texture}else return null}}}return d}function o(d,m){if(m===li)d.mapping=oi;else if(m===hs)d.mapping=Wn;return d}function l(d){let m=0,v=6;for(let S=0;S<v;S++)if(d[S]!==void 0)m++;return m===v}function c(d){let m=d.target;m.removeEventListener("dispose",c);let v=t.get(m);if(v!==void 0)t.delete(m),v.dispose()}function h(d){let m=d.target;m.removeEventListener("dispose",h);let v=n.get(m);if(v!==void 0)n.delete(m),v.dispose()}function u(){if(t=new WeakMap,n=new WeakMap,i!==null)i.dispose(),i=null}return{get:s,dispose:u}}function Nm(e){let t={};function n(i){if(t[i]!==void 0)return t[i];let s=e.getExtension(i);return t[i]=s,s}return{has:function(i){return n(i)!==null},init:function(){n("EXT_color_buffer_float"),n("WEBGL_clip_cull_distance"),n("OES_texture_float_linear"),n("EXT_color_buffer_half_float"),n("WEBGL_multisampled_render_to_texture"),n("WEBGL_render_shared_exponent")},get:function(i){let s=n(i);if(s===null)Qt("WebGLRenderer: "+i+" extension not supported.");return s}}}function Um(e,t,n,i){let s={},r=new WeakMap,a=new FinalizationRegistry((v)=>delete s[v]);function o(v){l(v.target)}function l(v){if(v.index!==null)t.remove(v.index);for(let p in v.attributes)t.remove(v.attributes[p]);v.removeEventListener("dispose",o),delete s[v.id],a.unregister(v);let S=r.get(v);if(S)t.remove(S),r.delete(v);if(i.releaseStatesOfGeometry(v),v.isInstancedBufferGeometry===!0)delete v._maxInstanceCount;n.memory.geometries--}function c(v,S){if(s[S.id]!==void 0)return S;return S.addEventListener("dispose",o),s[S.id]=new WeakRef(S),a.register(S,S.id,S),n.memory.geometries++,S}function h(v){let S=v.attributes;for(let p in S)t.update(S[p],e.ARRAY_BUFFER)}function u(v){let S=v.index,p=v.attributes.position,g=0;if(p===void 0)return;let w=S!==null?S.count:p.count-1,M=new(p.count>=65535?xr:_r)(Math.ceil(w/3)*6,1),T=M.array;if(S!==null){let f=S.array;g=S.version;for(let y=0,C=0;y<w;y+=3){let F=f[y+0],L=f[y+1],H=f[y+2];T[C++]=F,T[C++]=L,T[C++]=L,T[C++]=H,T[C++]=H,T[C++]=F}}else{g=p.version;for(let f=0,y=0;f<w;f+=3){let C=f+0,F=f+1,L=f+2;T[y++]=C,T[y++]=F,T[y++]=F,T[y++]=L,T[y++]=L,T[y++]=C}}M.version=g;let E=r.get(v);if(E)t.remove(E);r.set(v,M)}function d(v){let S=r.get(v);if(S){let p=v.index;if(p!==null){if(S.version<p.version)u(v)}}else u(v);return r.get(v)}function m(){for(let v in s){let S=s[v].deref();if(S!==void 0)l(S)}}return{get:c,update:h,getWireframeAttribute:d,dispose:m}}function Fm(e,t,n){let i;function s(u){i=u}let r,a;function o(u){r=u.type,a=u.bytesPerElement}function l(u,d){e.drawElements(i,d,r,u*a),n.update(d,i,1)}function c(u,d,m){if(m===0)return;e.drawElementsInstanced(i,d,r,u*a,m),n.update(d,i,m)}function h(u,d,m){if(m===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,d,0,r,u,0,m);let S=0;for(let p=0;p<m;p++)S+=d[p];n.update(S,i,1)}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function Om(e){let t={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,a,o){switch(n.calls++,a){case e.TRIANGLES:n.triangles+=o*(r/3);break;case e.LINES:n.lines+=o*(r/2);break;case e.LINE_STRIP:n.lines+=o*(r-1);break;case e.LINE_LOOP:n.lines+=o*r;break;case e.POINTS:n.points+=o*r;break;default:Pe("WebGLInfo: Unknown draw mode:",a);break}}function s(){n.calls=0,n.triangles=0,n.points=0,n.lines=0}return{memory:t,render:n,programs:null,autoReset:!0,reset:s,update:i}}function Bm(e,t,n){let i=new WeakMap,s=new it;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=h!==void 0?h.length:0,d=i.get(o);if(d===void 0||d.count!==u){let C=function(){f.dispose(),i.delete(o),o.removeEventListener("dispose",C)};if(d!==void 0)d.texture.dispose();let m=o.morphAttributes.position!==void 0,v=o.morphAttributes.normal!==void 0,S=o.morphAttributes.color!==void 0,p=o.morphAttributes.position||[],g=o.morphAttributes.normal||[],w=o.morphAttributes.color||[],A=0;if(m===!0)A=1;if(v===!0)A=2;if(S===!0)A=3;let M=o.attributes.position.count*A,T=1;if(M>t.maxTextureSize)T=Math.ceil(M/t.maxTextureSize),M=t.maxTextureSize;let E=new Float32Array(M*T*4*u),f=new pr(E,M,T,u);f.type=bn,f.needsUpdate=!0;let y=A*4;for(let F=0;F<u;F++){let L=p[F],H=g[F],N=w[F],U=M*T*4*F;for(let q=0;q<L.count;q++){let Q=q*y;if(m===!0)s.fromBufferAttribute(L,q),E[U+Q+0]=s.x,E[U+Q+1]=s.y,E[U+Q+2]=s.z,E[U+Q+3]=0;if(v===!0)s.fromBufferAttribute(H,q),E[U+Q+4]=s.x,E[U+Q+5]=s.y,E[U+Q+6]=s.z,E[U+Q+7]=0;if(S===!0)s.fromBufferAttribute(N,q),E[U+Q+8]=s.x,E[U+Q+9]=s.y,E[U+Q+10]=s.z,E[U+Q+11]=N.itemSize===4?s.w:1}}d={count:u,texture:f,size:new Ae(M,T)},i.set(o,d),o.addEventListener("dispose",C)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(e,"morphTexture",a.morphTexture,n);else{let m=0;for(let S=0;S<c.length;S++)m+=c[S];let v=o.morphTargetsRelative?1:1-m;l.getUniforms().setValue(e,"morphTargetBaseInfluence",v),l.getUniforms().setValue(e,"morphTargetInfluences",c)}l.getUniforms().setValue(e,"morphTargetsTexture",d.texture,n),l.getUniforms().setValue(e,"morphTargetsTextureSize",d.size)}return{update:r}}function km(e,t,n,i,s){let r=new WeakMap;function a(c){let h=s.render.frame,u=c.geometry,d=t.get(c,u);if(r.get(d)!==h)t.update(d),r.set(d,h);if(c.isInstancedMesh){if(c.hasEventListener("dispose",l)===!1)c.addEventListener("dispose",l);if(r.get(c)!==h){if(n.update(c.instanceMatrix,e.ARRAY_BUFFER),c.instanceColor!==null)n.update(c.instanceColor,e.ARRAY_BUFFER);r.set(c,h)}}if(c.isSkinnedMesh){let m=c.skeleton;if(r.get(m)!==h)m.update(),r.set(m,h)}return d}function o(){r=new WeakMap}function l(c){let h=c.target;if(h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),n.remove(h.instanceMatrix),h.instanceColor!==null)n.remove(h.instanceColor)}return{update:a,dispose:o}}var zm={[ga]:"LINEAR_TONE_MAPPING",[_a]:"REINHARD_TONE_MAPPING",[xa]:"CINEON_TONE_MAPPING",[va]:"ACES_FILMIC_TONE_MAPPING",[ba]:"AGX_TONE_MAPPING",[cs]:"NEUTRAL_TONE_MAPPING",[ya]:"CUSTOM_TONE_MAPPING"};function Hm(e,t,n,i,s,r){let a=new tn(t,n,{type:e,depthBuffer:s,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new Gt;h.setAttribute("position",new Tt([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new Tt([0,2,0,0,2,0],2));let u=new Mo({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),d=new Nt(h,u),m=new Rr(-1,1,1,-1,0,1),v=null,S=null,p=!1,g,w=null,A=[],M=!1,T=performance.now();this.setSize=function(E,f){if(a.setSize(E,f),o!==null)o.setSize(E,f);if(l!==null)l.setSize(E,f);for(let y=0;y<A.length;y++){let C=A[y];if(C.setSize)C.setSize(E,f)}},this.setEffects=function(E){A=E,M=A.length>0&&A[0].isRenderPass===!0;let{width:f,height:y}=a;if(A.length>0&&o===null)o=new tn(f,y,{type:en,depthBuffer:!1,stencilBuffer:!1}),l=new tn(f,y,{type:en,depthBuffer:!1,stencilBuffer:!1});let C=s===!0&&A.some((F)=>F.needsDepthTexture===!0);if(C!==(a.depthTexture!==null)){if(C===!0&&c===null){if(c=new qn(f,y),r===!0)c.format=Nn,c.type=ci}a.dispose(),a.depthTexture=C?c:null,a.resolveDepthBuffer=C,a.storeMultisampledDepthBuffer=C}for(let F=0;F<A.length;F++){let L=A[F];if(L.setSize)L.setSize(f,y);if(C&&L.needsDepthTexture===!0&&L.setDepthTexture)L.setDepthTexture(c)}},this.begin=function(E,f){if(p)return!1;if(E.toneMapping===yn&&A.length===0)return!1;if(w=f,f!==null){let{width:y,height:C}=f;if(a.width!==y||a.height!==C)this.setSize(y,C)}if(M===!1)E.setRenderTarget(a);return g=E.toneMapping,E.toneMapping=yn,!0},this.hasRenderPass=function(){return M},this.end=function(E){E.toneMapping=g,p=!0;let f=performance.now(),y=(f-T)/1000;T=f;let C=a,F=o;for(let L=0;L<A.length;L++){let H=A[L];if(H.enabled===!1)continue;if(H.render(E,F,C,y),H.needsSwap!==!1)C=F,F=F===o?l:o}if(v!==E.outputColorSpace||S!==E.toneMapping){if(v=E.outputColorSpace,S=E.toneMapping,u.defines={},$e.getTransfer(v)===st)u.defines.SRGB_TRANSFER="";let L=zm[S];if(L)u.defines[L]="";u.needsUpdate=!0}u.uniforms.tDiffuse.value=C.texture,E.setRenderTarget(w),E.render(d,m),w=null,p=!1},this.isCompositing=function(){return p},this.dispose=function(){if(a.dispose(),o!==null)o.dispose();if(l!==null)l.dispose();if(c!==null)c.dispose();h.dispose(),u.dispose()}}var nu=new Mt,iu=new qn(1,1),su=new Sr(1),ru=new pr,au=new bo,ou=new yr,Nh=[],Uh=[],Fh=new Float32Array(16),Oh=new Float32Array(9),Bh=new Float32Array(4);function ji(e,t,n){let i=e[0];if(i<=0||i>0)return e;let s=t*n,r=Nh[s];if(r===void 0)r=new Float32Array(s),Nh[s]=r;if(t!==0){i.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=n,e[a].toArray(r,o)}return r}function xt(e,t){if(e.length!==t.length)return!1;for(let n=0,i=e.length;n<i;n++)if(e[n]!==t[n])return!1;return!0}function vt(e,t){for(let n=0,i=t.length;n<i;n++)e[n]=t[n]}function Nr(e,t){let n=Uh[t];if(n===void 0)n=new Int32Array(t),Uh[t]=n;for(let i=0;i!==t;++i)n[i]=e.allocateTextureUnit();return n}function Gm(e,t){let n=this.cache;if(n[0]===t)return;e.uniform1f(this.addr,t),n[0]=t}function Vm(e,t){let n=this.cache;if(t.x!==void 0){if(n[0]!==t.x||n[1]!==t.y)e.uniform2f(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y}else{if(xt(n,t))return;e.uniform2fv(this.addr,t),vt(n,t)}}function Wm(e,t){let n=this.cache;if(t.x!==void 0){if(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)e.uniform3f(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z}else if(t.r!==void 0){if(n[0]!==t.r||n[1]!==t.g||n[2]!==t.b)e.uniform3f(this.addr,t.r,t.g,t.b),n[0]=t.r,n[1]=t.g,n[2]=t.b}else{if(xt(n,t))return;e.uniform3fv(this.addr,t),vt(n,t)}}function Xm(e,t){let n=this.cache;if(t.x!==void 0){if(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)e.uniform4f(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w}else{if(xt(n,t))return;e.uniform4fv(this.addr,t),vt(n,t)}}function qm(e,t){let n=this.cache,i=t.elements;if(i===void 0){if(xt(n,t))return;e.uniformMatrix2fv(this.addr,!1,t),vt(n,t)}else{if(xt(n,i))return;Bh.set(i),e.uniformMatrix2fv(this.addr,!1,Bh),vt(n,i)}}function Ym(e,t){let n=this.cache,i=t.elements;if(i===void 0){if(xt(n,t))return;e.uniformMatrix3fv(this.addr,!1,t),vt(n,t)}else{if(xt(n,i))return;Oh.set(i),e.uniformMatrix3fv(this.addr,!1,Oh),vt(n,i)}}function $m(e,t){let n=this.cache,i=t.elements;if(i===void 0){if(xt(n,t))return;e.uniformMatrix4fv(this.addr,!1,t),vt(n,t)}else{if(xt(n,i))return;Fh.set(i),e.uniformMatrix4fv(this.addr,!1,Fh),vt(n,i)}}function Zm(e,t){let n=this.cache;if(t=Number(t),n[0]===t)return;e.uniform1i(this.addr,t),n[0]=t}function Jm(e,t){let n=this.cache;if(t.x!==void 0){if(n[0]!==t.x||n[1]!==t.y)e.uniform2i(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y}else{if(xt(n,t))return;e.uniform2iv(this.addr,t),vt(n,t)}}function Km(e,t){let n=this.cache;if(t.x!==void 0){if(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)e.uniform3i(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z}else{if(xt(n,t))return;e.uniform3iv(this.addr,t),vt(n,t)}}function jm(e,t){let n=this.cache;if(t.x!==void 0){if(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)e.uniform4i(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w}else{if(xt(n,t))return;e.uniform4iv(this.addr,t),vt(n,t)}}function Qm(e,t){let n=this.cache;if(n[0]===t)return;e.uniform1ui(this.addr,t),n[0]=t}function eg(e,t){let n=this.cache;if(t.x!==void 0){if(n[0]!==t.x||n[1]!==t.y)e.uniform2ui(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y}else{if(xt(n,t))return;e.uniform2uiv(this.addr,t),vt(n,t)}}function tg(e,t){let n=this.cache;if(t.x!==void 0){if(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)e.uniform3ui(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z}else{if(xt(n,t))return;e.uniform3uiv(this.addr,t),vt(n,t)}}function ng(e,t){let n=this.cache;if(t.x!==void 0){if(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)e.uniform4ui(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w}else{if(xt(n,t))return;e.uniform4uiv(this.addr,t),vt(n,t)}}function Ur(e){if(e.version===0)e.compareFunction=ho,e.needsUpdate=!0;return e}function ig(e,t,n){let i=this.cache,s=n.allocateTextureUnit();if(i[0]!==s)e.uniform1i(this.addr,s),i[0]=s;let r;if(this.type===e.SAMPLER_2D_SHADOW)r=Ur(iu);else r=nu;n.setTexture2D(t||r,s)}function sg(e,t,n){let i=this.cache,s=n.allocateTextureUnit();if(i[0]!==s)e.uniform1i(this.addr,s),i[0]=s;n.setTexture3D(t||au,s)}function rg(e,t,n){let i=this.cache,s=n.allocateTextureUnit();if(i[0]!==s)e.uniform1i(this.addr,s),i[0]=s;let r;if(this.type===e.SAMPLER_CUBE_SHADOW)r=Ur(su);else r=ou;n.setTextureCube(t||r,s)}function ag(e,t,n){let i=this.cache,s=n.allocateTextureUnit();if(i[0]!==s)e.uniform1i(this.addr,s),i[0]=s;n.setTexture2DArray(t||ru,s)}function og(e){switch(e){case 5126:return Gm;case 35664:return Vm;case 35665:return Wm;case 35666:return Xm;case 35674:return qm;case 35675:return Ym;case 35676:return $m;case 5124:case 35670:return Zm;case 35667:case 35671:return Jm;case 35668:case 35672:return Km;case 35669:case 35673:return jm;case 5125:return Qm;case 36294:return eg;case 36295:return tg;case 36296:return ng;case 35678:case 36198:case 36298:case 36306:case 35682:return ig;case 35679:case 36299:case 36307:return sg;case 35680:case 36300:case 36308:case 36293:return rg;case 36289:case 36303:case 36311:case 36292:return ag}}function lg(e,t){e.uniform1fv(this.addr,t)}function cg(e,t){let n=ji(t,this.size,2);e.uniform2fv(this.addr,n)}function hg(e,t){let n=ji(t,this.size,3);e.uniform3fv(this.addr,n)}function ug(e,t){let n=ji(t,this.size,4);e.uniform4fv(this.addr,n)}function dg(e,t){let n=ji(t,this.size,4);e.uniformMatrix2fv(this.addr,!1,n)}function fg(e,t){let n=ji(t,this.size,9);e.uniformMatrix3fv(this.addr,!1,n)}function pg(e,t){let n=ji(t,this.size,16);e.uniformMatrix4fv(this.addr,!1,n)}function mg(e,t){e.uniform1iv(this.addr,t)}function gg(e,t){e.uniform2iv(this.addr,t)}function _g(e,t){e.uniform3iv(this.addr,t)}function xg(e,t){e.uniform4iv(this.addr,t)}function vg(e,t){e.uniform1uiv(this.addr,t)}function yg(e,t){e.uniform2uiv(this.addr,t)}function bg(e,t){e.uniform3uiv(this.addr,t)}function Sg(e,t){e.uniform4uiv(this.addr,t)}function Mg(e,t,n){let i=this.cache,s=t.length,r=Nr(n,s);if(!xt(i,r))e.uniform1iv(this.addr,r),vt(i,r);let a;if(this.type===e.SAMPLER_2D_SHADOW)a=Ur(iu);else a=nu;for(let o=0;o!==s;++o)n.setTexture2D(t[o]||a,r[o])}function wg(e,t,n){let i=this.cache,s=t.length,r=Nr(n,s);if(!xt(i,r))e.uniform1iv(this.addr,r),vt(i,r);for(let a=0;a!==s;++a)n.setTexture3D(t[a]||au,r[a])}function Eg(e,t,n){let i=this.cache,s=t.length,r=Nr(n,s);if(!xt(i,r))e.uniform1iv(this.addr,r),vt(i,r);let a;if(this.type===e.SAMPLER_CUBE_SHADOW)a=Ur(su);else a=ou;for(let o=0;o!==s;++o)n.setTextureCube(t[o]||a,r[o])}function Tg(e,t,n){let i=this.cache,s=t.length,r=Nr(n,s);if(!xt(i,r))e.uniform1iv(this.addr,r),vt(i,r);for(let a=0;a!==s;++a)n.setTexture2DArray(t[a]||ru,r[a])}function Ag(e){switch(e){case 5126:return lg;case 35664:return cg;case 35665:return hg;case 35666:return ug;case 35674:return dg;case 35675:return fg;case 35676:return pg;case 5124:case 35670:return mg;case 35667:case 35671:return gg;case 35668:case 35672:return _g;case 35669:case 35673:return xg;case 5125:return vg;case 36294:return yg;case 36295:return bg;case 36296:return Sg;case 35678:case 36198:case 36298:case 36306:case 35682:return Mg;case 35679:case 36299:case 36307:return wg;case 35680:case 36300:case 36308:case 36293:return Eg;case 36289:case 36303:case 36311:case 36292:return Tg}}class lu{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=og(t.type)}}class cu{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=Ag(t.type)}}class hu{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let i=this.seq;for(let s=0,r=i.length;s!==r;++s){let a=i[s];a.setValue(e,t[a.id],n)}}}var Go=/(\w+)(\])?(\[|\.)?/g;function kh(e,t){e.seq.push(t),e.map[t.id]=t}function Rg(e,t,n){let i=e.name,s=i.length;Go.lastIndex=0;while(!0){let r=Go.exec(i),a=Go.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l)o=o|0;if(c===void 0||c==="["&&a+2===s){kh(n,c===void 0?new lu(o,e,t):new cu(o,e,t));break}else{let u=n.map[o];if(u===void 0)u=new hu(o),kh(n,u);n=u}}}class Ms{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let a=e.getActiveUniform(t,r),o=e.getUniformLocation(t,a.name);Rg(a,o,this)}let i=[],s=[];for(let r of this.seq)if(r.type===e.SAMPLER_2D_SHADOW||r.type===e.SAMPLER_CUBE_SHADOW||r.type===e.SAMPLER_2D_ARRAY_SHADOW)i.push(r);else s.push(r);if(i.length>0)this.seq=i.concat(s)}setValue(e,t,n,i){let s=this.map[t];if(s!==void 0)s.setValue(e,n,i)}setOptional(e,t,n){let i=t[n];if(i!==void 0)this.setValue(e,n,i)}static upload(e,t,n,i){for(let s=0,r=t.length;s!==r;++s){let a=t[s],o=n[a.id];if(o.needsUpdate!==!1)a.setValue(e,o.value,i)}}static seqWithValue(e,t){let n=[];for(let i=0,s=e.length;i!==s;++i){let r=e[i];if(r.id in t)n.push(r)}return n}}function zh(e,t,n){let i=e.createShader(t);return e.shaderSource(i,n),e.compileShader(i),i}var Cg=37297,Pg=0;function Lg(e,t){let n=e.split(`
`),i=[],s=Math.max(t-6,0),r=Math.min(t+6,n.length);for(let a=s;a<r;a++){let o=a+1;i.push(`${o===t?">":" "} ${o}: ${n[a]}`)}return i.join(`
`)}var Hh=new Ne;function Ig(e){$e._getMatrix(Hh,$e.workingColorSpace,e);let t=`mat3( ${Hh.elements.map((n)=>n.toFixed(4))} )`;switch($e.getTransfer(e)){case oo:return[t,"LinearTransferOETF"];case st:return[t,"sRGBTransferOETF"];default:return Le("WebGLProgram: Unsupported color space: ",e),[t,"LinearTransferOETF"]}}function Gh(e,t,n){let i=e.getShaderParameter(t,e.COMPILE_STATUS),r=(e.getShaderInfoLog(t)||"").trim();if(i&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return n.toUpperCase()+`

`+r+`

`+Lg(e.getShaderSource(t),o)}else return r}function Dg(e,t){let n=Ig(t);return[`vec4 ${e}( vec4 value ) {`,`	return ${n[1]}( vec4( ${n[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var Ng={[ga]:"Linear",[_a]:"Reinhard",[xa]:"Cineon",[va]:"ACESFilmic",[ba]:"AgX",[cs]:"Neutral",[ya]:"Custom"};function Ug(e,t){let n=Ng[t];if(n===void 0)return Le("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+e+"( vec3 color ) { return LinearToneMapping( color ); }";return"vec3 "+e+"( vec3 color ) { return "+n+"ToneMapping( color ); }"}var Lr=new D;function Fg(){$e.getLuminanceCoefficients(Lr);let e=Lr.x.toFixed(4),t=Lr.y.toFixed(4),n=Lr.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${e}, ${t}, ${n} );`,"\treturn dot( weights, rgb );","}"].join(`
`)}function Og(e){return[e.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",e.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Ss).join(`
`)}function Bg(e){let t=[];for(let n in e){let i=e[n];if(i===!1)continue;t.push("#define "+n+" "+i)}return t.join(`
`)}function kg(e,t){let n={},i=e.getProgramParameter(t,e.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){let r=e.getActiveAttrib(t,s),a=r.name,o=1;if(r.type===e.FLOAT_MAT2)o=2;if(r.type===e.FLOAT_MAT3)o=3;if(r.type===e.FLOAT_MAT4)o=4;n[a]={type:r.type,location:e.getAttribLocation(t,a),locationSize:o}}return n}function Ss(e){return e!==""}function Vh(e,t){let n=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return e.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function Wh(e,t){return e.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var zg=/^[ \t]*#include +<([\w\d./]+)>/gm;function Wo(e){return e.replace(zg,Hg)}function Hg(e,t){let n=ze[t];if(n===void 0)throw Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return Wo(n)}var Gg=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Xh(e){return e.replace(Gg,Vg)}function Vg(e,t,n,i){let s="";for(let r=parseInt(t);r<parseInt(n);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function qh(e){let t=`precision ${e.precision} float;
	precision ${e.precision} int;
	precision ${e.precision} sampler2D;
	precision ${e.precision} samplerCube;
	precision ${e.precision} sampler3D;
	precision ${e.precision} sampler2DArray;
	precision ${e.precision} sampler2DShadow;
	precision ${e.precision} samplerCubeShadow;
	precision ${e.precision} sampler2DArrayShadow;
	precision ${e.precision} isampler2D;
	precision ${e.precision} isampler3D;
	precision ${e.precision} isamplerCube;
	precision ${e.precision} isampler2DArray;
	precision ${e.precision} usampler2D;
	precision ${e.precision} usampler3D;
	precision ${e.precision} usamplerCube;
	precision ${e.precision} usampler2DArray;
	`;if(e.precision==="highp")t+=`
#define HIGH_PRECISION`;else if(e.precision==="mediump")t+=`
#define MEDIUM_PRECISION`;else if(e.precision==="lowp")t+=`
#define LOW_PRECISION`;return t}var Wg={[ri]:"SHADOWMAP_TYPE_PCF",[Hi]:"SHADOWMAP_TYPE_VSM"};function Xg(e){return Wg[e.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var qg={[Wn]:"ENVMAP_MODE_REFRACTION"};function Yg(e){if(e.envMap===!1)return"ENVMAP_MODE_REFLECTION";return qg[e.envMapMode]||"ENVMAP_MODE_REFLECTION"}var $g={[eh]:"ENVMAP_BLENDING_MULTIPLY",[th]:"ENVMAP_BLENDING_MIX",[nh]:"ENVMAP_BLENDING_ADD"};function Zg(e){if(e.envMap===!1)return"ENVMAP_BLENDING_NONE";return $g[e.combine]||"ENVMAP_BLENDING_NONE"}function Jg(e,t,n,i){let s=e.getContext(),{defines:r,vertexShader:a,fragmentShader:o}=n,l=Xg(n),c=n.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=Yg(n),u=Zg(n),d=Og(n),m=Bg(r),v=s.createProgram(),S,p,g=n.glslVersion?"#version "+n.glslVersion+`
`:"";if(n.isRawShaderMaterial){if(S=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,m].filter(Ss).join(`
`),S.length>0)S+=`
`;if(p=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,m].filter(Ss).join(`
`),p.length>0)p+=`
`}else S=[qh(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,m,n.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",n.batching?"#define USE_BATCHING":"",n.batchingColor?"#define USE_BATCHING_COLOR":"",n.instancing?"#define USE_INSTANCING":"",n.instancingColor?"#define USE_INSTANCING_COLOR":"",n.instancingMorph?"#define USE_INSTANCING_MORPH":"",n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.map?"#define USE_MAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+h:"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.displacementMap?"#define USE_DISPLACEMENTMAP":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.mapUv?"#define MAP_UV "+n.mapUv:"",n.alphaMapUv?"#define ALPHAMAP_UV "+n.alphaMapUv:"",n.lightMapUv?"#define LIGHTMAP_UV "+n.lightMapUv:"",n.aoMapUv?"#define AOMAP_UV "+n.aoMapUv:"",n.emissiveMapUv?"#define EMISSIVEMAP_UV "+n.emissiveMapUv:"",n.bumpMapUv?"#define BUMPMAP_UV "+n.bumpMapUv:"",n.normalMapUv?"#define NORMALMAP_UV "+n.normalMapUv:"",n.displacementMapUv?"#define DISPLACEMENTMAP_UV "+n.displacementMapUv:"",n.metalnessMapUv?"#define METALNESSMAP_UV "+n.metalnessMapUv:"",n.roughnessMapUv?"#define ROUGHNESSMAP_UV "+n.roughnessMapUv:"",n.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+n.anisotropyMapUv:"",n.clearcoatMapUv?"#define CLEARCOATMAP_UV "+n.clearcoatMapUv:"",n.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+n.clearcoatNormalMapUv:"",n.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+n.clearcoatRoughnessMapUv:"",n.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+n.diffuseRoughnessMapUv:"",n.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+n.iridescenceMapUv:"",n.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+n.iridescenceThicknessMapUv:"",n.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+n.sheenColorMapUv:"",n.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+n.sheenRoughnessMapUv:"",n.specularMapUv?"#define SPECULARMAP_UV "+n.specularMapUv:"",n.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+n.specularColorMapUv:"",n.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+n.specularIntensityMapUv:"",n.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+n.transmissionMapUv:"",n.thicknessMapUv?"#define THICKNESSMAP_UV "+n.thicknessMapUv:"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexNormals?"#define HAS_NORMAL":"",n.vertexColors?"#define USE_COLOR":"",n.vertexAlphas?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.flatShading?"#define FLAT_SHADED":"",n.skinning?"#define USE_SKINNING":"",n.morphTargets?"#define USE_MORPHTARGETS":"",n.morphNormals&&n.flatShading===!1?"#define USE_MORPHNORMALS":"",n.morphColors?"#define USE_MORPHCOLORS":"",n.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+n.morphTextureStride:"",n.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+n.morphTargetsCount:"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+l:"",n.sizeAttenuation?"#define USE_SIZEATTENUATION":"",n.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",n.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","\tattribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","\tattribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","\tuniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","\tattribute vec2 uv1;","#endif","#ifdef USE_UV2","\tattribute vec2 uv2;","#endif","#ifdef USE_UV3","\tattribute vec2 uv3;","#endif","#ifdef USE_TANGENT","\tattribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","\tattribute vec4 color;","#elif defined( USE_COLOR )","\tattribute vec3 color;","#endif","#ifdef USE_SKINNING","\tattribute vec4 skinIndex;","\tattribute vec4 skinWeight;","#endif",`
`].filter(Ss).join(`
`),p=[qh(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,m,n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",n.map?"#define USE_MAP":"",n.matcap?"#define USE_MATCAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+c:"",n.envMap?"#define "+h:"",n.envMap?"#define "+u:"",n.envMapPMREM?"#define ENVMAP_MAX_LOD "+n.envMapMaxLod+".0":"",n.envMapPMREM?"#define ENVMAP_SIZE "+n.envMapSize+".0":"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoat?"#define USE_CLEARCOAT":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",n.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",n.dispersion?"#define USE_DISPERSION":"",n.retroreflection?"#define USE_RETROREFLECTION":"",n.iridescence?"#define USE_IRIDESCENCE":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaTest?"#define USE_ALPHATEST":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.sheen?"#define USE_SHEEN":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexColors||n.instancingColor?"#define USE_COLOR":"",n.vertexAlphas||n.batchingColor?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.gradientMap?"#define USE_GRADIENTMAP":"",n.flatShading?"#define FLAT_SHADED":"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+l:"",n.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",n.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",n.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",n.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",n.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",n.toneMapping!==yn?"#define TONE_MAPPING":"",n.toneMapping!==yn?ze.tonemapping_pars_fragment:"",n.toneMapping!==yn?Ug("toneMapping",n.toneMapping):"",n.dithering?"#define DITHERING":"",n.opaque?"#define OPAQUE":"",ze.colorspace_pars_fragment,Dg("linearToOutputTexel",n.outputColorSpace),Fg(),n.useDepthPacking?"#define DEPTH_PACKING "+n.depthPacking:"",`
`].filter(Ss).join(`
`);if(a=Wo(a),a=Vh(a,n),a=Wh(a,n),o=Wo(o),o=Vh(o,n),o=Wh(o,n),a=Xh(a),o=Xh(o),n.isRawShaderMaterial!==!0)g=`#version 300 es
`,S=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+S,p=["#define varying in",n.glslVersion===fo?"":"layout(location = 0) out highp vec4 pc_fragColor;",n.glslVersion===fo?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p;let w=g+S+a,A=g+p+o,M=zh(s,s.VERTEX_SHADER,w),T=zh(s,s.FRAGMENT_SHADER,A);if(s.attachShader(v,M),s.attachShader(v,T),n.index0AttributeName!==void 0)s.bindAttribLocation(v,0,n.index0AttributeName);else if(n.hasPositionAttribute===!0)s.bindAttribLocation(v,0,"position");s.linkProgram(v);function E(F){if(e.debug.checkShaderErrors){let L=s.getProgramInfoLog(v)||"",H=s.getShaderInfoLog(M)||"",N=s.getShaderInfoLog(T)||"",U=L.trim(),q=H.trim(),Q=N.trim(),k=!0,te=!0;if(s.getProgramParameter(v,s.LINK_STATUS)===!1)if(k=!1,typeof e.debug.onShaderError==="function")e.debug.onShaderError(s,v,M,T);else{let X=Gh(s,M,"vertex"),j=Gh(s,T,"fragment");Pe("WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(v,s.VALIDATE_STATUS)+`

Material Name: `+F.name+`
Material Type: `+F.type+`

Program Info Log: `+U+`
`+X+`
`+j)}else if(U!=="")Le("WebGLProgram: Program Info Log:",U);else if(q===""||Q==="")te=!1;if(te)F.diagnostics={runnable:k,programLog:U,vertexShader:{log:q,prefix:S},fragmentShader:{log:Q,prefix:p}}}s.deleteShader(M),s.deleteShader(T),f=new Ms(s,v),y=kg(s,v)}let f;this.getUniforms=function(){if(f===void 0)E(this);return f};let y;this.getAttributes=function(){if(y===void 0)E(this);return y};let C=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){if(C===!1)C=s.getProgramParameter(v,Cg);return C},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(v),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=Pg++,this.cacheKey=t,this.usedTimes=1,this.program=v,this.vertexShader=M,this.fragmentShader=T,this}var Kg=0;class uu{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let i=this._getShaderCacheForMaterial(e);if(i.has(t)===!1)i.add(t),t.usedTimes++;if(i.has(n)===!1)i.add(n),n.usedTimes++;return this}remove(e){let t=this.materialCache.get(e);for(let n of t)if(n.usedTimes--,n.usedTimes===0)this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);if(n===void 0)n=new Set,t.set(e,n);return n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);if(n===void 0)n=new du(e),t.set(e,n);return n}}class du{constructor(e){this.id=Kg++,this.code=e,this.usedTimes=0}}function jg(e){return e===ui||e===ur||e===dr}function Qg(e,t,n,i,s,r){let a=new mr,o=new uu,l=new Set,c=[],h=new Map,u=i.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function m(f){if(l.add(f),f===0)return"uv";return`uv${f}`}function v(f,y,C,F,L,H){let N=F.fog,U=L.geometry,q=f.isMeshStandardMaterial||f.isMeshLambertMaterial||f.isMeshPhongMaterial?F.environment:null,Q=f.isMeshStandardMaterial||f.isMeshLambertMaterial&&!f.envMap||f.isMeshPhongMaterial&&!f.envMap,k=t.get(f.envMap||q,Q),te=d[f.type],X=i.precision;if(f.precision!==null){if(X=i.getMaxPrecision(f.precision),X!==f.precision)Le("WebGLProgram.getParameters:",f.precision,"not supported, using",X,"instead.")}let j=U.morphAttributes.position||U.morphAttributes.normal||U.morphAttributes.color,Se=j!==void 0?j.length:0,_e=0;if(U.morphAttributes.position!==void 0)_e=1;if(U.morphAttributes.normal!==void 0)_e=2;if(U.morphAttributes.color!==void 0)_e=3;let J,ne,ye,Re;if(te){let fe=En[te];J=fe.vertexShader,ne=fe.fragmentShader}else{J=f.vertexShader,ne=f.fragmentShader;let fe=o.getVertexShaderStage(f),He=o.getFragmentShaderStage(f);o.update(f,fe,He),ye=fe.id,Re=He.id}let Ce=e.getRenderTarget(),be=e.state.buffers.depth.getReversed(),Qe=L.isInstancedMesh===!0,We=L.isBatchedMesh===!0,Oe=!!f.map,ot=!!f.matcap,Je=!!k,ut=Je&&k.isPMREMTexture===!0,pt=!!f.aoMap,wt=!!f.lightMap,sn=!!f.bumpMap&&f.wireframe===!1,dt=!!f.normalMap,Et=!!f.displacementMap,Wt=!!f.emissiveMap,Ft=!!f.metalnessMap,rn=!!f.roughnessMap,I=f.anisotropy>0,an=f.clearcoat>0,tt=f.diffuseRoughness>0,bt=f.dispersion>0,he=f.retroreflectivity>0,rt=f.iridescence>0,Ie=f.sheen>0,Ue=f.transmission>0,Rt=I&&!!f.anisotropyMap,b=an&&!!f.clearcoatMap,_=an&&!!f.clearcoatNormalMap,O=an&&!!f.clearcoatRoughnessMap,ee=tt&&!!f.diffuseRoughnessMap,Z=rt&&!!f.iridescenceMap,se=rt&&!!f.iridescenceThicknessMap,oe=Ie&&!!f.sheenColorMap,V=Ie&&!!f.sheenRoughnessMap,Y=!!f.specularMap,ae=!!f.specularColorMap,Ee=!!f.specularIntensityMap,R=Ue&&!!f.transmissionMap,W=Ue&&!!f.thicknessMap,K=!!f.gradientMap,ie=!!f.alphaMap,de=f.alphaTest>0,pe=!!f.alphaHash,ge=!!f.extensions,re=yn;if(f.toneMapped){if(Ce===null||Ce.isXRRenderTarget===!0)re=e.toneMapping}let Be=ut?k.isCompressedCubeTexture?k.image[0].mipmaps:k.mipmaps:null,we={shaderID:te,shaderType:f.type,shaderName:f.name,vertexShader:J,fragmentShader:ne,defines:f.defines,customVertexShaderID:ye,customFragmentShaderID:Re,isRawShaderMaterial:f.isRawShaderMaterial===!0,glslVersion:f.glslVersion,precision:X,batching:We,batchingColor:We&&L._colorsTexture!==null,instancing:Qe,instancingColor:Qe&&L.instanceColor!==null,instancingMorph:Qe&&L.morphTexture!==null,outputColorSpace:Ce===null?e.outputColorSpace:Ce.isXRRenderTarget===!0?Ce.texture.colorSpace:$e.workingColorSpace,alphaToCoverage:!!f.alphaToCoverage,map:Oe,matcap:ot,envMap:Je,envMapMode:Je&&k.mapping,envMapPMREM:ut,envMapMaxLod:ut?Be.length-1:null,envMapSize:ut?Be[0].width:null,aoMap:pt,lightMap:wt,bumpMap:sn,normalMap:dt,displacementMap:Et,emissiveMap:Wt,normalMapObjectSpace:dt&&f.normalMapType===dh,normalMapTangentSpace:dt&&f.normalMapType===ro,packedNormalMap:dt&&f.normalMapType===ro&&jg(f.normalMap.format),metalnessMap:Ft,roughnessMap:rn,anisotropy:I,anisotropyMap:Rt,clearcoat:an,clearcoatMap:b,clearcoatNormalMap:_,clearcoatRoughnessMap:O,diffuseRoughness:tt,diffuseRoughnessMap:ee,dispersion:bt,retroreflection:he,iridescence:rt,iridescenceMap:Z,iridescenceThicknessMap:se,sheen:Ie,sheenColorMap:oe,sheenRoughnessMap:V,specularMap:Y,specularColorMap:ae,specularIntensityMap:Ee,transmission:Ue,transmissionMap:R,thicknessMap:W,gradientMap:K,opaque:f.transparent===!1&&f.blending===ls&&f.alphaToCoverage===!1,alphaMap:ie,alphaTest:de,alphaHash:pe,combine:f.combine,mapUv:Oe&&m(f.map.channel),aoMapUv:pt&&m(f.aoMap.channel),lightMapUv:wt&&m(f.lightMap.channel),bumpMapUv:sn&&m(f.bumpMap.channel),normalMapUv:dt&&m(f.normalMap.channel),displacementMapUv:Et&&m(f.displacementMap.channel),emissiveMapUv:Wt&&m(f.emissiveMap.channel),metalnessMapUv:Ft&&m(f.metalnessMap.channel),roughnessMapUv:rn&&m(f.roughnessMap.channel),anisotropyMapUv:Rt&&m(f.anisotropyMap.channel),clearcoatMapUv:b&&m(f.clearcoatMap.channel),clearcoatNormalMapUv:_&&m(f.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:O&&m(f.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:ee&&m(f.diffuseRoughnessMap.channel),iridescenceMapUv:Z&&m(f.iridescenceMap.channel),iridescenceThicknessMapUv:se&&m(f.iridescenceThicknessMap.channel),sheenColorMapUv:oe&&m(f.sheenColorMap.channel),sheenRoughnessMapUv:V&&m(f.sheenRoughnessMap.channel),specularMapUv:Y&&m(f.specularMap.channel),specularColorMapUv:ae&&m(f.specularColorMap.channel),specularIntensityMapUv:Ee&&m(f.specularIntensityMap.channel),transmissionMapUv:R&&m(f.transmissionMap.channel),thicknessMapUv:W&&m(f.thicknessMap.channel),alphaMapUv:ie&&m(f.alphaMap.channel),vertexTangents:!!U.attributes.tangent&&(dt||I),vertexNormals:!!U.attributes.normal,vertexColors:f.vertexColors,vertexAlphas:f.vertexColors===!0&&!!U.attributes.color&&U.attributes.color.itemSize===4,pointsUvs:L.isPoints===!0&&!!U.attributes.uv&&(Oe||ie),fog:!!N,useFog:f.fog===!0,fogExp2:!!N&&N.isFogExp2,flatShading:f.wireframe===!1&&(f.flatShading===!0||U.attributes.normal===void 0&&dt===!1&&(f.isMeshLambertMaterial||f.isMeshPhongMaterial||f.isMeshStandardMaterial||f.isMeshPhysicalMaterial)),sizeAttenuation:f.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:be,skinning:L.isSkinnedMesh===!0,hasPositionAttribute:U.attributes.position!==void 0,morphTargets:U.morphAttributes.position!==void 0,morphNormals:U.morphAttributes.normal!==void 0,morphColors:U.morphAttributes.color!==void 0,morphTargetsCount:Se,morphTextureStride:_e,numSunLights:y.sun.length,numDirLights:y.directional.length,numPointLights:y.point.length,numSpotLights:y.spot.length,numSpotLightMaps:y.spotLightMap.length,numRectAreaLights:y.rectArea.length,numHemiLights:y.hemi.length,numSunLightShadows:y.sunShadowMap.length,numDirLightShadows:y.directionalShadowMap.length,numPointLightShadows:y.pointShadowMap.length,numSpotLightShadows:y.spotShadowMap.length,numSpotLightShadowsWithMaps:y.numSpotLightShadowsWithMaps,numLightProbeGrids:H.filter((fe)=>fe.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:f.dithering,shadowMapEnabled:e.shadowMap.enabled&&C.length>0,shadowMapType:e.shadowMap.type,toneMapping:re,decodeVideoTexture:Oe&&f.map.isVideoTexture===!0&&$e.getTransfer(f.map.colorSpace)===st,decodeVideoTextureEmissive:Wt&&f.emissiveMap.isVideoTexture===!0&&$e.getTransfer(f.emissiveMap.colorSpace)===st,premultipliedAlpha:f.premultipliedAlpha,doubleSided:f.side===Bt,flipSided:f.side===Dt,useDepthPacking:f.depthPacking>=0,depthPacking:f.depthPacking||0,index0AttributeName:f.index0AttributeName,extensionClipCullDistance:ge&&f.extensions.clipCullDistance===!0&&n.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(ge&&f.extensions.multiDraw===!0||We)&&n.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:n.has("KHR_parallel_shader_compile"),customProgramCacheKey:f.customProgramCacheKey()};return we.vertexUv1s=l.has(1),we.vertexUv2s=l.has(2),we.vertexUv3s=l.has(3),l.clear(),we}function S(f){let y=[];if(f.shaderID)y.push(f.shaderID);else y.push(f.customVertexShaderID),y.push(f.customFragmentShaderID);if(f.defines!==void 0)for(let C in f.defines)y.push(C),y.push(f.defines[C]);if(f.isRawShaderMaterial===!1)p(y,f),g(y,f);return y.push(f.customProgramCacheKey),y.join()}function p(f,y){f.push(y.precision),f.push(y.outputColorSpace),f.push(y.envMapMode),f.push(y.envMapPMREM),f.push(y.envMapMaxLod),f.push(y.envMapSize),f.push(y.mapUv),f.push(y.alphaMapUv),f.push(y.lightMapUv),f.push(y.aoMapUv),f.push(y.bumpMapUv),f.push(y.normalMapUv),f.push(y.displacementMapUv),f.push(y.emissiveMapUv),f.push(y.metalnessMapUv),f.push(y.roughnessMapUv),f.push(y.anisotropyMapUv),f.push(y.clearcoatMapUv),f.push(y.clearcoatNormalMapUv),f.push(y.clearcoatRoughnessMapUv),f.push(y.diffuseRoughnessMapUv),f.push(y.iridescenceMapUv),f.push(y.iridescenceThicknessMapUv),f.push(y.sheenColorMapUv),f.push(y.sheenRoughnessMapUv),f.push(y.specularMapUv),f.push(y.specularColorMapUv),f.push(y.specularIntensityMapUv),f.push(y.transmissionMapUv),f.push(y.thicknessMapUv),f.push(y.combine),f.push(y.fogExp2),f.push(y.sizeAttenuation),f.push(y.morphTargetsCount),f.push(y.numSunLights),f.push(y.numDirLights),f.push(y.numPointLights),f.push(y.numSpotLights),f.push(y.numSpotLightMaps),f.push(y.numHemiLights),f.push(y.numRectAreaLights),f.push(y.numSunLightShadows),f.push(y.numDirLightShadows),f.push(y.numPointLightShadows),f.push(y.numSpotLightShadows),f.push(y.numSpotLightShadowsWithMaps),f.push(y.numLightProbeGrids),f.push(y.shadowMapType),f.push(y.toneMapping),f.push(y.numClippingPlanes),f.push(y.numClipIntersection),f.push(y.depthPacking)}function g(f,y){if(a.disableAll(),y.instancing)a.enable(0);if(y.instancingColor)a.enable(1);if(y.instancingMorph)a.enable(2);if(y.matcap)a.enable(3);if(y.envMap)a.enable(4);if(y.normalMapObjectSpace)a.enable(5);if(y.normalMapTangentSpace)a.enable(6);if(y.clearcoat)a.enable(7);if(y.iridescence)a.enable(8);if(y.alphaTest)a.enable(9);if(y.vertexColors)a.enable(10);if(y.vertexAlphas)a.enable(11);if(y.vertexUv1s)a.enable(12);if(y.vertexUv2s)a.enable(13);if(y.vertexUv3s)a.enable(14);if(y.vertexTangents)a.enable(15);if(y.anisotropy)a.enable(16);if(y.alphaHash)a.enable(17);if(y.batching)a.enable(18);if(y.dispersion)a.enable(19);if(y.retroreflection)a.enable(24);if(y.diffuseRoughness)a.enable(25);if(y.batchingColor)a.enable(20);if(y.gradientMap)a.enable(21);if(y.packedNormalMap)a.enable(22);if(y.vertexNormals)a.enable(23);if(f.push(a.mask),a.disableAll(),y.fog)a.enable(0);if(y.useFog)a.enable(1);if(y.flatShading)a.enable(2);if(y.logarithmicDepthBuffer)a.enable(3);if(y.reversedDepthBuffer)a.enable(4);if(y.skinning)a.enable(5);if(y.morphTargets)a.enable(6);if(y.morphNormals)a.enable(7);if(y.morphColors)a.enable(8);if(y.premultipliedAlpha)a.enable(9);if(y.shadowMapEnabled)a.enable(10);if(y.doubleSided)a.enable(11);if(y.flipSided)a.enable(12);if(y.useDepthPacking)a.enable(13);if(y.dithering)a.enable(14);if(y.transmission)a.enable(15);if(y.sheen)a.enable(16);if(y.opaque)a.enable(17);if(y.pointsUvs)a.enable(18);if(y.decodeVideoTexture)a.enable(19);if(y.decodeVideoTextureEmissive)a.enable(20);if(y.alphaToCoverage)a.enable(21);if(y.numLightProbeGrids>0)a.enable(22);if(y.hasPositionAttribute)a.enable(23);f.push(a.mask)}function w(f){let y=d[f.type],C;if(y){let F=En[y];C=wr.clone(F.uniforms)}else C=f.uniforms;return C}function A(f,y){let C=h.get(y);if(C!==void 0)++C.usedTimes;else C=new Jg(e,y,f,s),c.push(C),h.set(y,C);return C}function M(f){if(--f.usedTimes===0){let y=c.indexOf(f);c[y]=c[c.length-1],c.pop(),h.delete(f.cacheKey),f.destroy()}}function T(f){o.remove(f)}function E(){o.dispose()}return{getParameters:v,getProgramCacheKey:S,getUniforms:w,acquireProgram:A,releaseProgram:M,releaseShaderCache:T,programs:c,dispose:E}}function e0(){let e=new WeakMap;function t(a){return e.has(a)}function n(a){let o=e.get(a);if(o===void 0)o={},e.set(a,o);return o}function i(a){e.delete(a)}function s(a,o,l){e.get(a)[o]=l}function r(){e=new WeakMap}return{has:t,get:n,remove:i,update:s,dispose:r}}function t0(e,t){if(e.groupOrder!==t.groupOrder)return e.groupOrder-t.groupOrder;else if(e.renderOrder!==t.renderOrder)return e.renderOrder-t.renderOrder;else if(e.material.id!==t.material.id)return e.material.id-t.material.id;else if(e.materialVariant!==t.materialVariant)return e.materialVariant-t.materialVariant;else if(e.z!==t.z)return e.z-t.z;else return e.id-t.id}function Yh(e,t){if(e.groupOrder!==t.groupOrder)return e.groupOrder-t.groupOrder;else if(e.renderOrder!==t.renderOrder)return e.renderOrder-t.renderOrder;else if(e.z!==t.z)return t.z-e.z;else return e.id-t.id}function $h(){let e=[],t=0,n=[],i=[],s=[];function r(){t=0,n.length=0,i.length=0,s.length=0}function a(d){let m=0;if(d.isInstancedMesh)m+=2;if(d.isSkinnedMesh)m+=1;return m}function o(d,m,v,S,p,g){let w=e[t];if(w===void 0)w={id:d.id,object:d,geometry:m,material:v,materialVariant:a(d),groupOrder:S,renderOrder:d.renderOrder,z:p,group:g},e[t]=w;else w.id=d.id,w.object=d,w.geometry=m,w.material=v,w.materialVariant=a(d),w.groupOrder=S,w.renderOrder=d.renderOrder,w.z=p,w.group=g;return t++,w}function l(d,m,v,S,p,g,w){if(w.reversedDepth===!0)p=-p;let A=o(d,m,v,S,p,g);if(v.transmission>0)i.push(A);else if(v.transparent===!0)s.push(A);else n.push(A)}function c(d,m,v,S,p,g){let w=o(d,m,v,S,p,g);if(v.transmission>0)i.unshift(w);else if(v.transparent===!0)s.unshift(w);else n.unshift(w)}function h(d,m){if(n.length>1)n.sort(d||t0);if(i.length>1)i.sort(m||Yh);if(s.length>1)s.sort(m||Yh)}function u(){for(let d=t,m=e.length;d<m;d++){let v=e[d];if(v.id===null)break;v.id=null,v.object=null,v.geometry=null,v.material=null,v.group=null}}return{opaque:n,transmissive:i,transparent:s,init:r,push:l,unshift:c,finish:u,sort:h}}function n0(){let e=new WeakMap;function t(i,s){let r=e.get(i),a;if(r===void 0)a=new $h,e.set(i,[a]);else if(s>=r.length)a=new $h,r.push(a);else a=r[s];return a}function n(){e=new WeakMap}return{get:t,dispose:n}}function i0(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case"SunLight":case"DirectionalLight":n={direction:new D,color:new Fe};break;case"SpotLight":n={position:new D,direction:new D,color:new Fe,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":n={position:new D,color:new Fe,distance:0,decay:0};break;case"HemisphereLight":n={direction:new D,skyColor:new Fe,groundColor:new Fe};break;case"RectAreaLight":n={color:new Fe,position:new D,halfWidth:new D,halfHeight:new D};break}return e[t.id]=n,n}}}function s0(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case"SunLight":case"DirectionalLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ae};break;case"SpotLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ae};break;case"PointLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ae,shadowCameraNear:1,shadowCameraFar:1000};break}return e[t.id]=n,n}}}var r0=0;function a0(e,t){return(t.castShadow?2:0)-(e.castShadow?2:0)+(t.map?1:0)-(e.map?1:0)}function o0(e){let t=new i0,n=s0(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},s=new D,r=new ct,a=new ct;function o(c){let h=0,u=0,d=0,m=0,v=0,S=0,p=0,g=0,w=0,A=0,M=0,T=0,E=0,f=0,y=0,C=0;c.sort(a0);for(let L=0,H=c.length;L<H;L++){let N=c[L],{color:U,intensity:q,distance:Q}=N,k=null;if(N.shadow&&N.shadow.map)if(N.shadow.map.texture.format===ui)k=N.shadow.map.texture;else k=N.shadow.map.depthTexture||N.shadow.map.texture;if(N.isAmbientLight)h+=U.r*q,u+=U.g*q,d+=U.b*q;else if(N.isSunLight){let te=t.get(N);if(te.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let X=N.shadow,j=n.get(N);j.shadowIntensity=X.intensity,j.shadowBias=X.bias,j.shadowNormalBias=X.normalBias,j.shadowRadius=X.radius,j.shadowMapSize.copy(X.mapSize).multiply(X.getFrameExtents()),i.sunShadow[v]=j,i.sunShadowMap[v]=k;let Se=X.getViewportCount();for(let _e=0;_e<Se;_e++)i.sunShadowMatrix[S+_e]=X.getMatrix(_e),i.sunShadowCascade[S+_e]=X._cascadeData[_e];S+=Se,v++}i.sun[m]=te,m++}else if(N.isDirectionalLight){let te=t.get(N);if(te.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let X=N.shadow,j=n.get(N);j.shadowIntensity=X.intensity,j.shadowBias=X.bias,j.shadowNormalBias=X.normalBias,j.shadowRadius=X.radius,j.shadowMapSize=X.mapSize,i.directionalShadow[p]=j,i.directionalShadowMap[p]=k,i.directionalShadowMatrix[p]=N.shadow.matrix,T++}i.directional[p]=te,p++}else if(N.isSpotLight){let te=t.get(N);te.position.setFromMatrixPosition(N.matrixWorld),te.color.copy(U).multiplyScalar(q),te.distance=Q,te.coneCos=Math.cos(N.angle),te.penumbraCos=Math.cos(N.angle*(1-N.penumbra)),te.decay=N.decay,i.spot[w]=te;let X=N.shadow;if(N.map){if(i.spotLightMap[y]=N.map,y++,X.updateMatrices(N),N.castShadow)C++}if(i.spotLightMatrix[w]=X.matrix,N.castShadow){let j=n.get(N);j.shadowIntensity=X.intensity,j.shadowBias=X.bias,j.shadowNormalBias=X.normalBias,j.shadowRadius=X.radius,j.shadowMapSize=X.mapSize,i.spotShadow[w]=j,i.spotShadowMap[w]=k,f++}w++}else if(N.isRectAreaLight){let te=t.get(N);te.color.copy(U).multiplyScalar(q),te.halfWidth.set(N.width*0.5,0,0),te.halfHeight.set(0,N.height*0.5,0),i.rectArea[A]=te,A++}else if(N.isPointLight){let te=t.get(N);if(te.color.copy(N.color).multiplyScalar(N.intensity),te.distance=N.distance,te.decay=N.decay,N.castShadow){let X=N.shadow,j=n.get(N);j.shadowIntensity=X.intensity,j.shadowBias=X.bias,j.shadowNormalBias=X.normalBias,j.shadowRadius=X.radius,j.shadowMapSize=X.mapSize,j.shadowCameraNear=X.camera.near,j.shadowCameraFar=X.camera.far,i.pointShadow[g]=j,i.pointShadowMap[g]=k,i.pointShadowMatrix[g]=N.shadow.matrix,E++}i.point[g]=te,g++}else if(N.isHemisphereLight){let te=t.get(N);te.skyColor.copy(N.color).multiplyScalar(q),te.groundColor.copy(N.groundColor).multiplyScalar(q),i.hemi[M]=te,M++}}if(A>0)if(e.has("OES_texture_float_linear")===!0)i.rectAreaLTC1=ue.LTC_FLOAT_1,i.rectAreaLTC2=ue.LTC_FLOAT_2;else i.rectAreaLTC1=ue.LTC_HALF_1,i.rectAreaLTC2=ue.LTC_HALF_2;i.ambient[0]=h,i.ambient[1]=u,i.ambient[2]=d;let F=i.hash;if(F.sunLength!==m||F.directionalLength!==p||F.pointLength!==g||F.spotLength!==w||F.rectAreaLength!==A||F.hemiLength!==M||F.numSunShadows!==v||F.numDirectionalShadows!==T||F.numPointShadows!==E||F.numSpotShadows!==f||F.numSpotMaps!==y)i.sun.length=m,i.directional.length=p,i.spot.length=w,i.rectArea.length=A,i.point.length=g,i.hemi.length=M,i.sunShadow.length=v,i.sunShadowMap.length=v,i.sunShadowMatrix.length=S,i.sunShadowCascade.length=S,i.directionalShadow.length=T,i.directionalShadowMap.length=T,i.directionalShadowMatrix.length=T,i.pointShadow.length=E,i.pointShadowMap.length=E,i.pointShadowMatrix.length=E,i.spotShadow.length=f,i.spotShadowMap.length=f,i.spotLightMatrix.length=f+y-C,i.spotLightMap.length=y,i.numSpotLightShadowsWithMaps=C,F.sunLength=m,F.directionalLength=p,F.pointLength=g,F.spotLength=w,F.rectAreaLength=A,F.hemiLength=M,F.numSunShadows=v,F.numDirectionalShadows=T,F.numPointShadows=E,F.numSpotShadows=f,F.numSpotMaps=y,i.version=r0++}function l(c,h){let u=0,d=0,m=0,v=0,S=0,p=0,g=h.matrixWorldInverse;for(let w=0,A=c.length;w<A;w++){let M=c[w];if(M.isSunLight){let T=i.sun[u];T.direction.setFromMatrixPosition(M.matrixWorld),T.direction.transformDirection(g),u++}else if(M.isDirectionalLight){let T=i.directional[d];T.direction.setFromMatrixPosition(M.matrixWorld),s.setFromMatrixPosition(M.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),d++}else if(M.isSpotLight){let T=i.spot[v];T.position.setFromMatrixPosition(M.matrixWorld),T.position.applyMatrix4(g),T.direction.setFromMatrixPosition(M.matrixWorld),s.setFromMatrixPosition(M.target.matrixWorld),T.direction.sub(s),T.direction.transformDirection(g),v++}else if(M.isRectAreaLight){let T=i.rectArea[S];T.position.setFromMatrixPosition(M.matrixWorld),T.position.applyMatrix4(g),a.identity(),r.copy(M.matrixWorld),r.premultiply(g),a.extractRotation(r),T.halfWidth.set(M.width*0.5,0,0),T.halfHeight.set(0,M.height*0.5,0),T.halfWidth.applyMatrix4(a),T.halfHeight.applyMatrix4(a),S++}else if(M.isPointLight){let T=i.point[m];T.position.setFromMatrixPosition(M.matrixWorld),T.position.applyMatrix4(g),m++}else if(M.isHemisphereLight){let T=i.hemi[p];T.direction.setFromMatrixPosition(M.matrixWorld),T.direction.transformDirection(g),p++}}}return{setup:o,setupView:l,state:i}}function Zh(e){let t=new o0(e),n=[],i=[],s=[];function r(u){h.camera=u,n.length=0,i.length=0,s.length=0}function a(u){if(u.isLightProbeGrid)s.push(u);else n.push(u)}function o(u){i.push(u)}function l(){t.setup(n),s.sort((u,d)=>u.priority-d.priority||u.id-d.id)}function c(u){t.setupView(n,u)}let h={lightsArray:n,shadowsArray:i,lightProbeGridArray:s,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function l0(e){let t=new WeakMap;function n(s,r=0){let a=t.get(s),o;if(a===void 0)o=new Zh(e),t.set(s,[o]);else if(r>=a.length)o=new Zh(e),a.push(o);else o=a[r];return o}function i(){t=new WeakMap}return{get:n,dispose:i}}var c0=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,h0=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,u0=[new D(1,0,0),new D(-1,0,0),new D(0,1,0),new D(0,-1,0),new D(0,0,1),new D(0,0,-1)],d0=[new D(0,-1,0),new D(0,-1,0),new D(0,0,1),new D(0,0,-1),new D(0,-1,0),new D(0,-1,0)],Jh=new ct,bs=new D,Vo=new D;function f0(e,t,n){let i=new si,s=new Ae,r=new Ae,a=new it,o=new wo,l=new Eo,c={},h=n.maxTextureSize,u={[Gi]:Dt,[Dt]:Gi,[Bt]:Bt},d=new mn({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Ae},radius:{value:4}},vertexShader:c0,fragmentShader:h0}),m=d.clone();m.defines.HORIZONTAL_PASS=1;let v=new Gt;v.setAttribute("position",new ft(new Float32Array([-1,-1,0.5,3,-1,0.5,-1,3,0.5]),3));let S=new Nt(v,d),p=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ri;let g=this.type;this.render=function(E,f,y){if(p.enabled===!1)return;if(p.autoUpdate===!1&&p.needsUpdate===!1)return;if(E.length===0)return;if(this.type===Tc)Le("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ri;let C=e.getRenderTarget(),F=e.getActiveCubeFace(),L=e.getActiveMipmapLevel(),H=e.state;if(H.setBlending(ai),H.buffers.depth.getReversed()===!0)H.buffers.color.setClear(0,0,0,0);else H.buffers.color.setClear(1,1,1,1);H.buffers.depth.setTest(!0),H.setScissorTest(!1);let N=g!==this.type;if(N)f.traverse(function(U){if(U.material)if(Array.isArray(U.material))U.material.forEach((q)=>q.needsUpdate=!0);else U.material.needsUpdate=!0});for(let U=0,q=E.length;U<q;U++){let Q=E[U],k=Q.shadow;if(k===void 0){Le("WebGLShadowMap:",Q,"has no shadow.");continue}if(k.autoUpdate===!1&&k.needsUpdate===!1)continue;s.copy(k.mapSize);let te=k.getFrameExtents();if(s.multiply(te),r.copy(k.mapSize),s.x>h||s.y>h){if(s.x>h)r.x=Math.floor(h/te.x),s.x=r.x*te.x,k.mapSize.x=r.x;if(s.y>h)r.y=Math.floor(h/te.y),s.y=r.y*te.y,k.mapSize.y=r.y}let X=e.state.buffers.depth.getReversed();if(k.camera._reversedDepth=X,k.map===null||N===!0){if(k.map!==null){if(k.map.depthTexture!==null)k.map.depthTexture.dispose(),k.map.depthTexture=null;k.map.dispose()}if(this.type===Hi){if(Q.isPointLight){Le("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}k.map=new tn(s.x,s.y,{format:ui,type:en,minFilter:zt,magFilter:zt,generateMipmaps:!1}),k.map.texture.name=Q.name+".shadowMap",k.map.depthTexture=new qn(s.x,s.y,bn),k.map.depthTexture.name=Q.name+".shadowMapDepth",k.map.depthTexture.format=hi,k.map.depthTexture.compareFunction=null,k.map.depthTexture.minFilter=$t,k.map.depthTexture.magFilter=$t}else{if(Q.isPointLight)k.map=new Dr(s.x),k.map.depthTexture=new Sr(s.x,Xn);else k.map=new tn(s.x,s.y),k.map.depthTexture=new qn(s.x,s.y,Xn);if(k.map.depthTexture.name=Q.name+".shadowMap",k.map.depthTexture.format=hi,this.type===ri)k.map.depthTexture.compareFunction=X?co:lo,k.map.depthTexture.minFilter=zt,k.map.depthTexture.magFilter=zt;else k.map.depthTexture.compareFunction=null,k.map.depthTexture.minFilter=$t,k.map.depthTexture.magFilter=$t}k.camera.updateProjectionMatrix()}if(k.map.isWebGLCubeRenderTarget!==!0&&(k.map.width!==s.x||k.map.height!==s.y))k.map.setSize(s.x,s.y);let j=k.map.isWebGLCubeRenderTarget?6:k.getViewportCount();if(Q.isPointLight!==!0)k.updateMatrices(Q,y);let Se=(k.camera.layers.mask&4294967294)!==0?k.camera.layers:y.layers;for(let _e=0;_e<j;_e++){let J=k.getCamera(_e);if(Q.isPointLight){let{camera:ne,matrix:ye}=k,Re=Q.distance||ne.far;if(Re!==ne.far)ne.far=Re,ne.updateProjectionMatrix();bs.setFromMatrixPosition(Q.matrixWorld),ne.position.copy(bs),Vo.copy(ne.position),Vo.add(u0[_e]),ne.up.copy(d0[_e]),ne.lookAt(Vo),ne.updateMatrixWorld(),ye.makeTranslation(-bs.x,-bs.y,-bs.z),Jh.multiplyMatrices(ne.projectionMatrix,ne.matrixWorldInverse),k._frustum.setFromProjectionMatrix(Jh,ne.coordinateSystem,ne.reversedDepth)}if(k.map.isWebGLCubeRenderTarget)e.setRenderTarget(k.map,_e),e.clear();else{if(_e===0)e.setRenderTarget(k.map),e.clear();let ne=k.getViewport(_e);a.set(r.x*ne.x,r.y*ne.y,r.x*ne.z,r.y*ne.w),H.viewport(a)}i=k.getFrustum(_e),M(f,y,J,Q,Se,this.type)}if(k.isPointLightShadow!==!0&&this.type===Hi)w(k,y);k.needsUpdate=!1}g=this.type,p.needsUpdate=!1,e.setRenderTarget(C,F,L)};function w(E,f){let y=t.update(S);if(d.defines.VSM_SAMPLES!==E.blurSamples)d.defines.VSM_SAMPLES=E.blurSamples,m.defines.VSM_SAMPLES=E.blurSamples,d.needsUpdate=!0,m.needsUpdate=!0;if(E.mapPass===null)E.mapPass=new tn(s.x,s.y,{format:ui,type:en});else if(E.mapPass.width!==E.map.width||E.mapPass.height!==E.map.height)E.mapPass.setSize(E.map.width,E.map.height);d.uniforms.shadow_pass.value=E.map.depthTexture,d.uniforms.resolution.value.set(E.map.width,E.map.height),d.uniforms.radius.value=E.radius,e.setRenderTarget(E.mapPass),e.clear(),e.renderBufferDirect(f,null,y,d,S,null),m.uniforms.shadow_pass.value=E.mapPass.texture,m.uniforms.resolution.value.set(E.map.width,E.map.height),m.uniforms.radius.value=E.radius,e.setRenderTarget(E.map),e.clear(),e.renderBufferDirect(f,null,y,m,S,null)}function A(E,f,y,C){let F=null,L=y.isPointLight===!0?E.customDistanceMaterial:E.customDepthMaterial;if(L!==void 0)F=L;else if(F=y.isPointLight===!0?l:o,e.localClippingEnabled&&f.clipShadows===!0&&Array.isArray(f.clippingPlanes)&&f.clippingPlanes.length!==0||f.displacementMap&&f.displacementScale!==0||f.alphaMap&&f.alphaTest>0||f.map&&f.alphaTest>0||f.alphaToCoverage===!0){let H=F.uuid,N=f.uuid,U=c[H];if(U===void 0)U={},c[H]=U;let q=U[N];if(q===void 0)q=F.clone(),U[N]=q,f.addEventListener("dispose",T);F=q}if(F.visible=f.visible,F.wireframe=f.wireframe,C===Hi)F.side=f.shadowSide!==null?f.shadowSide:f.side;else F.side=f.shadowSide!==null?f.shadowSide:u[f.side];if(F.alphaMap=f.alphaMap,F.alphaTest=f.alphaToCoverage===!0?0.5:f.alphaTest,F.map=f.map,F.clipShadows=f.clipShadows,F.clippingPlanes=f.clippingPlanes,F.clipIntersection=f.clipIntersection,F.displacementMap=f.displacementMap,F.displacementScale=f.displacementScale,F.displacementBias=f.displacementBias,F.wireframeLinewidth=f.wireframeLinewidth,F.linewidth=f.linewidth,y.isPointLight===!0&&F.isMeshDistanceMaterial===!0){let H=e.properties.get(F);H.light=y}return F}function M(E,f,y,C,F,L){if(E.visible===!1)return;if(E.layers.test(F)&&(E.isMesh||E.isLine||E.isPoints)){if((E.castShadow||E.receiveShadow&&L===Hi)&&(!E.frustumCulled||E.intersectsFrustum(i))){E.modelViewMatrix.multiplyMatrices(y.matrixWorldInverse,E.matrixWorld);let U=t.update(E),q=E.material;if(Array.isArray(q)){let Q=U.groups;for(let k=0,te=Q.length;k<te;k++){let X=Q[k],j=q[X.materialIndex];if(j&&j.visible){let Se=A(E,j,C,L);E.onBeforeShadow(e,E,f,y,U,Se,X),e.renderBufferDirect(y,null,U,Se,E,X),E.onAfterShadow(e,E,f,y,U,Se,X)}}}else if(q.visible){let Q=A(E,q,C,L);E.onBeforeShadow(e,E,f,y,U,Q,null),e.renderBufferDirect(y,null,U,Q,E,null),E.onAfterShadow(e,E,f,y,U,Q,null)}}}let N=E.children;for(let U=0,q=N.length;U<q;U++)M(N[U],f,y,C,F,L)}function T(E){E.target.removeEventListener("dispose",T);for(let y in c){let C=c[y],F=E.target.uuid;if(F in C)C[F].dispose(),delete C[F]}}}function p0(e,t){function n(){let R=!1,W=new it,K=null,ie=new it(0,0,0,0);return{setMask:function(de){if(K!==de&&!R)e.colorMask(de,de,de,de),K=de},setLocked:function(de){R=de},setClear:function(de,pe,ge,re,Be){if(Be===!0)de*=re,pe*=re,ge*=re;if(W.set(de,pe,ge,re),ie.equals(W)===!1)e.clearColor(de,pe,ge,re),ie.copy(W)},reset:function(){R=!1,K=null,ie.set(-1,0,0,0)}}}function i(){let R=!1,W=!1,K=null,ie=null,de=null;return{setReversed:function(pe){if(W!==pe){let ge=t.get("EXT_clip_control");if(pe)ge.clipControlEXT(ge.LOWER_LEFT_EXT,ge.ZERO_TO_ONE_EXT);else ge.clipControlEXT(ge.LOWER_LEFT_EXT,ge.NEGATIVE_ONE_TO_ONE_EXT);W=pe;let re=de;de=null,this.setClear(re)}},getReversed:function(){return W},setTest:function(pe){if(pe)be(e.DEPTH_TEST);else Qe(e.DEPTH_TEST)},setMask:function(pe){if(K!==pe&&!R)e.depthMask(pe),K=pe},setFunc:function(pe){if(W)pe=bh[pe];if(ie!==pe){switch(pe){case Yc:e.depthFunc(e.NEVER);break;case $c:e.depthFunc(e.ALWAYS);break;case Zc:e.depthFunc(e.LESS);break;case ma:e.depthFunc(e.LEQUAL);break;case Jc:e.depthFunc(e.EQUAL);break;case Kc:e.depthFunc(e.GEQUAL);break;case jc:e.depthFunc(e.GREATER);break;case Qc:e.depthFunc(e.NOTEQUAL);break;default:e.depthFunc(e.LEQUAL)}ie=pe}},setLocked:function(pe){R=pe},setClear:function(pe){if(de!==pe){if(de=pe,W)pe=1-pe;e.clearDepth(pe)}},reset:function(){R=!1,K=null,ie=null,de=null,W=!1}}}function s(){let R=!1,W=null,K=null,ie=null,de=null,pe=null,ge=null,re=null,Be=null;return{setTest:function(we){if(!R)if(we)be(e.STENCIL_TEST);else Qe(e.STENCIL_TEST)},setMask:function(we){if(W!==we&&!R)e.stencilMask(we),W=we},setFunc:function(we,fe,He){if(K!==we||ie!==fe||de!==He)e.stencilFunc(we,fe,He),K=we,ie=fe,de=He},setOp:function(we,fe,He){if(pe!==we||ge!==fe||re!==He)e.stencilOp(we,fe,He),pe=we,ge=fe,re=He},setLocked:function(we){R=we},setClear:function(we){if(Be!==we)e.clearStencil(we),Be=we},reset:function(){R=!1,W=null,K=null,ie=null,de=null,pe=null,ge=null,re=null,Be=null}}}let r=new n,a=new i,o=new s,l={},c=new WeakMap,h={},u={},d={},m=new WeakMap,v=[],S=null,p=!1,g=null,w=null,A=null,M=null,T=null,E=null,f=null,y=new Fe(0,0,0),C=0,F=!1,L=null,H=null,N=null,U=null,q=null,Q=e.getParameter(e.MAX_COMBINED_TEXTURE_IMAGE_UNITS),k=!1,te=0,X=e.getParameter(e.VERSION);if(X.indexOf("WebGL")!==-1)te=parseFloat(/^WebGL (\d)/.exec(X)[1]),k=te>=1;else if(X.indexOf("OpenGL ES")!==-1)te=parseFloat(/^OpenGL ES (\d)/.exec(X)[1]),k=te>=2;let j=null,Se={},_e=e.getParameter(e.SCISSOR_BOX),J=e.getParameter(e.VIEWPORT),ne=new it().fromArray(_e),ye=new it().fromArray(J);function Re(R,W,K,ie){let de=new Uint8Array(4),pe=e.createTexture();e.bindTexture(R,pe),e.texParameteri(R,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(R,e.TEXTURE_MAG_FILTER,e.NEAREST);for(let ge=0;ge<K;ge++)if(R===e.TEXTURE_3D||R===e.TEXTURE_2D_ARRAY)e.texImage3D(W,0,e.RGBA,1,1,ie,0,e.RGBA,e.UNSIGNED_BYTE,de);else e.texImage2D(W+ge,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,de);return pe}let Ce={};Ce[e.TEXTURE_2D]=Re(e.TEXTURE_2D,e.TEXTURE_2D,1),Ce[e.TEXTURE_CUBE_MAP]=Re(e.TEXTURE_CUBE_MAP,e.TEXTURE_CUBE_MAP_POSITIVE_X,6),Ce[e.TEXTURE_2D_ARRAY]=Re(e.TEXTURE_2D_ARRAY,e.TEXTURE_2D_ARRAY,1,1),Ce[e.TEXTURE_3D]=Re(e.TEXTURE_3D,e.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),be(e.DEPTH_TEST),a.setFunc(ma),dt(!1),Et(ua),be(e.CULL_FACE),wt(ai);function be(R){if(h[R]!==!0)e.enable(R),h[R]=!0}function Qe(R){if(h[R]!==!1)e.disable(R),h[R]=!1}function We(R,W){if(R===e.FRAMEBUFFER){if(d[e.DRAW_FRAMEBUFFER]===W&&d[e.READ_FRAMEBUFFER]===W)return!1;return e.bindFramebuffer(e.FRAMEBUFFER,W),d[e.DRAW_FRAMEBUFFER]=W,d[e.READ_FRAMEBUFFER]=W,!0}if(d[R]===W)return!1;return e.bindFramebuffer(R,W),d[R]=W,!0}function Oe(R){if(R===e.FRAMEBUFFER)R=e.DRAW_FRAMEBUFFER;return d[R]||null}function ot(R,W){let K=v,ie=!1;if(R){if(K=m.get(W),K===void 0)K=[],m.set(W,K);let de=R.textures;if(K.length!==de.length||K[0]!==e.COLOR_ATTACHMENT0){for(let pe=0,ge=de.length;pe<ge;pe++)K[pe]=e.COLOR_ATTACHMENT0+pe;K.length=de.length,ie=!0}}else if(K[0]!==e.BACK)K[0]=e.BACK,ie=!0;if(ie)e.drawBuffers(K)}function Je(R){if(S!==R)return e.useProgram(R),S=R,!0;return!1}let ut={[Vi]:e.FUNC_ADD,[Rc]:e.FUNC_SUBTRACT,[Cc]:e.FUNC_REVERSE_SUBTRACT};ut[Pc]=e.MIN,ut[Lc]=e.MAX;let pt={[Ic]:e.ZERO,[Dc]:e.ONE,[Nc]:e.SRC_COLOR,[Fc]:e.SRC_ALPHA,[Gc]:e.SRC_ALPHA_SATURATE,[zc]:e.DST_COLOR,[Bc]:e.DST_ALPHA,[Uc]:e.ONE_MINUS_SRC_COLOR,[Oc]:e.ONE_MINUS_SRC_ALPHA,[Hc]:e.ONE_MINUS_DST_COLOR,[kc]:e.ONE_MINUS_DST_ALPHA,[Vc]:e.CONSTANT_COLOR,[Wc]:e.ONE_MINUS_CONSTANT_COLOR,[Xc]:e.CONSTANT_ALPHA,[qc]:e.ONE_MINUS_CONSTANT_ALPHA};function wt(R,W,K,ie,de,pe,ge,re,Be,we){if(R===ai){if(p===!0)Qe(e.BLEND),p=!1;return}if(p===!1)be(e.BLEND),p=!0;if(R!==Ac){if(R!==g||we!==F){if(w!==Vi||T!==Vi)e.blendEquation(e.FUNC_ADD),w=Vi,T=Vi;if(we)switch(R){case ls:e.blendFuncSeparate(e.ONE,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case da:e.blendFunc(e.ONE,e.ONE);break;case fa:e.blendFuncSeparate(e.ZERO,e.ONE_MINUS_SRC_COLOR,e.ZERO,e.ONE);break;case pa:e.blendFuncSeparate(e.DST_COLOR,e.ONE_MINUS_SRC_ALPHA,e.ZERO,e.ONE);break;default:Pe("WebGLState: Invalid blending: ",R);break}else switch(R){case ls:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case da:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE);break;case fa:Pe("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case pa:Pe("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Pe("WebGLState: Invalid blending: ",R);break}A=null,M=null,E=null,f=null,y.set(0,0,0),C=0,g=R,F=we}return}if(de=de||W,pe=pe||K,ge=ge||ie,W!==w||de!==T)e.blendEquationSeparate(ut[W],ut[de]),w=W,T=de;if(K!==A||ie!==M||pe!==E||ge!==f)e.blendFuncSeparate(pt[K],pt[ie],pt[pe],pt[ge]),A=K,M=ie,E=pe,f=ge;if(re.equals(y)===!1||Be!==C)e.blendColor(re.r,re.g,re.b,Be),y.copy(re),C=Be;g=R,F=!1}function sn(R,W){R.side===Bt?Qe(e.CULL_FACE):be(e.CULL_FACE);let K=R.side===Dt;if(W)K=!K;dt(K),R.blending===ls&&R.transparent===!1?wt(ai):wt(R.blending,R.blendEquation,R.blendSrc,R.blendDst,R.blendEquationAlpha,R.blendSrcAlpha,R.blendDstAlpha,R.blendColor,R.blendAlpha,R.premultipliedAlpha),a.setFunc(R.depthFunc),a.setTest(R.depthTest),a.setMask(R.depthWrite),r.setMask(R.colorWrite);let ie=R.stencilWrite;if(o.setTest(ie),ie)o.setMask(R.stencilWriteMask),o.setFunc(R.stencilFunc,R.stencilRef,R.stencilFuncMask),o.setOp(R.stencilFail,R.stencilZFail,R.stencilZPass);Ft(R.polygonOffset,R.polygonOffsetFactor,R.polygonOffsetUnits),R.alphaToCoverage===!0?be(e.SAMPLE_ALPHA_TO_COVERAGE):Qe(e.SAMPLE_ALPHA_TO_COVERAGE)}function dt(R){if(L!==R){if(R)e.frontFace(e.CW);else e.frontFace(e.CCW);L=R}}function Et(R){if(R!==wc){if(be(e.CULL_FACE),R!==H)if(R===ua)e.cullFace(e.BACK);else if(R===Ec)e.cullFace(e.FRONT);else e.cullFace(e.FRONT_AND_BACK)}else Qe(e.CULL_FACE);H=R}function Wt(R){if(R!==N){if(k)e.lineWidth(R);N=R}}function Ft(R,W,K){if(R){if(be(e.POLYGON_OFFSET_FILL),U!==W||q!==K){if(U=W,q=K,a.getReversed())W=-W,K=-K;e.polygonOffset(W,K)}}else Qe(e.POLYGON_OFFSET_FILL)}function rn(R){if(R)be(e.SCISSOR_TEST);else Qe(e.SCISSOR_TEST)}function I(R){if(R===void 0)R=e.TEXTURE0+Q-1;if(j!==R)e.activeTexture(R),j=R}function an(R,W,K){if(K===void 0)if(j===null)K=e.TEXTURE0+Q-1;else K=j;let ie=Se[K];if(ie===void 0)ie={type:void 0,texture:void 0},Se[K]=ie;if(ie.type!==R||ie.texture!==W){if(j!==K)e.activeTexture(K),j=K;e.bindTexture(R,W||Ce[R]),ie.type=R,ie.texture=W}}function tt(){let R=Se[j];if(R!==void 0&&R.type!==void 0)e.bindTexture(R.type,null),R.type=void 0,R.texture=void 0}function bt(){try{e.compressedTexImage2D(...arguments)}catch(R){Pe("WebGLState:",R)}}function he(){try{e.compressedTexImage3D(...arguments)}catch(R){Pe("WebGLState:",R)}}function rt(){try{e.texSubImage2D(...arguments)}catch(R){Pe("WebGLState:",R)}}function Ie(){try{e.texSubImage3D(...arguments)}catch(R){Pe("WebGLState:",R)}}function Ue(){try{e.compressedTexSubImage2D(...arguments)}catch(R){Pe("WebGLState:",R)}}function Rt(){try{e.compressedTexSubImage3D(...arguments)}catch(R){Pe("WebGLState:",R)}}function b(){try{e.texStorage2D(...arguments)}catch(R){Pe("WebGLState:",R)}}function _(){try{e.texStorage3D(...arguments)}catch(R){Pe("WebGLState:",R)}}function O(){try{e.texImage2D(...arguments)}catch(R){Pe("WebGLState:",R)}}function ee(){try{e.texImage3D(...arguments)}catch(R){Pe("WebGLState:",R)}}function Z(R){if(u[R]!==void 0)return u[R];else return e.getParameter(R)}function se(R,W){if(u[R]!==W)e.pixelStorei(R,W),u[R]=W}function oe(R){if(ne.equals(R)===!1)e.scissor(R.x,R.y,R.z,R.w),ne.copy(R)}function V(R){if(ye.equals(R)===!1)e.viewport(R.x,R.y,R.z,R.w),ye.copy(R)}function Y(R,W){let K=c.get(W);if(K===void 0)K=new WeakMap,c.set(W,K);let ie=K.get(R);if(ie===void 0)ie=e.getUniformBlockIndex(W,R.name),e.uniformBlockBinding(W,ie,ie),K.set(R,ie)}function ae(R,W,K){let de=c.get(W).get(R);if(l[de]!==K)e.bindBufferBase(e.UNIFORM_BUFFER,de,K),l[de]=K}function Ee(){e.disable(e.BLEND),e.disable(e.CULL_FACE),e.disable(e.DEPTH_TEST),e.disable(e.POLYGON_OFFSET_FILL),e.disable(e.SCISSOR_TEST),e.disable(e.STENCIL_TEST),e.disable(e.SAMPLE_ALPHA_TO_COVERAGE),e.blendEquation(e.FUNC_ADD),e.blendFunc(e.ONE,e.ZERO),e.blendFuncSeparate(e.ONE,e.ZERO,e.ONE,e.ZERO),e.blendColor(0,0,0,0),e.colorMask(!0,!0,!0,!0),e.clearColor(0,0,0,0),e.depthMask(!0),e.depthFunc(e.LESS),a.setReversed(!1),e.clearDepth(1),e.stencilMask(4294967295),e.stencilFunc(e.ALWAYS,0,4294967295),e.stencilOp(e.KEEP,e.KEEP,e.KEEP),e.clearStencil(0),e.cullFace(e.BACK),e.frontFace(e.CCW),e.polygonOffset(0,0),e.activeTexture(e.TEXTURE0),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),e.bindFramebuffer(e.READ_FRAMEBUFFER,null),e.useProgram(null),e.lineWidth(1),e.scissor(0,0,e.canvas.width,e.canvas.height),e.viewport(0,0,e.canvas.width,e.canvas.height),e.pixelStorei(e.PACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),e.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,e.BROWSER_DEFAULT_WEBGL),e.pixelStorei(e.PACK_ROW_LENGTH,0),e.pixelStorei(e.PACK_SKIP_PIXELS,0),e.pixelStorei(e.PACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_ROW_LENGTH,0),e.pixelStorei(e.UNPACK_IMAGE_HEIGHT,0),e.pixelStorei(e.UNPACK_SKIP_PIXELS,0),e.pixelStorei(e.UNPACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_SKIP_IMAGES,0),h={},u={},j=null,Se={},d={},l={},m=new WeakMap,v=[],S=null,p=!1,g=null,w=null,A=null,M=null,T=null,E=null,f=null,y=new Fe(0,0,0),C=0,F=!1,L=null,H=null,N=null,U=null,q=null,ne.set(0,0,e.canvas.width,e.canvas.height),ye.set(0,0,e.canvas.width,e.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:be,disable:Qe,bindFramebuffer:We,getBoundFramebuffer:Oe,drawBuffers:ot,useProgram:Je,setBlending:wt,setMaterial:sn,setFlipSided:dt,setCullFace:Et,setLineWidth:Wt,setPolygonOffset:Ft,setScissorTest:rn,activeTexture:I,bindTexture:an,unbindTexture:tt,compressedTexImage2D:bt,compressedTexImage3D:he,texImage2D:O,texImage3D:ee,pixelStorei:se,getParameter:Z,updateUBOMapping:Y,uniformBlockBinding:ae,texStorage2D:b,texStorage3D:_,texSubImage2D:rt,texSubImage3D:Ie,compressedTexSubImage2D:Ue,compressedTexSubImage3D:Rt,scissor:oe,viewport:V,reset:Ee}}function m0(e,t,n,i,s,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Ae,h=new WeakMap,u=new Set,d,m=new WeakMap,v=new Set,S=new FinalizationRegistry((b)=>v.delete(b)),p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch(b){}function g(b,_){return p?new OffscreenCanvas(b,_):Bi("canvas")}function w(b,_,O){let ee=1,Z=Rt(b);if(Z.width>O||Z.height>O)ee=O/Math.max(Z.width,Z.height);if(ee<1)if(typeof HTMLImageElement<"u"&&b instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&b instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&b instanceof ImageBitmap||typeof VideoFrame<"u"&&b instanceof VideoFrame){let se=Math.floor(ee*Z.width),oe=Math.floor(ee*Z.height);if(d===void 0)d=g(se,oe);let V=_?g(se,oe):d;return V.width=se,V.height=oe,V.getContext("2d").drawImage(b,0,0,se,oe),Le("WebGLRenderer: Texture has been resized from ("+Z.width+"x"+Z.height+") to ("+se+"x"+oe+")."),V}else{if("data"in b)Le("WebGLRenderer: Image in DataTexture is too big ("+Z.width+"x"+Z.height+").");return b}return b}function A(b){if(b.type===bn&&(t.has("OES_texture_float_linear")===!1||t.has("EXT_color_buffer_float")===!1))return!1;return b.generateMipmaps}function M(b){e.generateMipmap(b)}function T(b){if(b.isWebGLCubeRenderTarget)return e.TEXTURE_CUBE_MAP;if(b.isWebGL3DRenderTarget)return e.TEXTURE_3D;if(b.isWebGLArrayRenderTarget||b.isCompressedArrayTexture)return e.TEXTURE_2D_ARRAY;return e.TEXTURE_2D}function E(b,_,O,ee,Z,se=!1){if(b!==null){if(e[b]!==void 0)return e[b];Le("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+b+"'")}let oe;if(ee){if(oe=t.get("EXT_texture_norm16"),!oe)Le("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension")}let V=_;if(_===e.RED){if(O===e.FLOAT)V=e.R32F;if(O===e.HALF_FLOAT)V=e.R16F;if(O===e.UNSIGNED_BYTE)V=e.R8;if(O===e.UNSIGNED_SHORT&&oe)V=oe.R16_EXT;if(O===e.SHORT&&oe)V=oe.R16_SNORM_EXT}if(_===e.RED_INTEGER){if(O===e.UNSIGNED_BYTE)V=e.R8UI;if(O===e.UNSIGNED_SHORT)V=e.R16UI;if(O===e.UNSIGNED_INT)V=e.R32UI;if(O===e.BYTE)V=e.R8I;if(O===e.SHORT)V=e.R16I;if(O===e.INT)V=e.R32I}if(_===e.RG){if(O===e.FLOAT)V=e.RG32F;if(O===e.HALF_FLOAT)V=e.RG16F;if(O===e.UNSIGNED_BYTE)V=e.RG8;if(O===e.UNSIGNED_SHORT&&oe)V=oe.RG16_EXT;if(O===e.SHORT&&oe)V=oe.RG16_SNORM_EXT}if(_===e.RG_INTEGER){if(O===e.UNSIGNED_BYTE)V=e.RG8UI;if(O===e.UNSIGNED_SHORT)V=e.RG16UI;if(O===e.UNSIGNED_INT)V=e.RG32UI;if(O===e.BYTE)V=e.RG8I;if(O===e.SHORT)V=e.RG16I;if(O===e.INT)V=e.RG32I}if(_===e.RGB_INTEGER){if(O===e.UNSIGNED_BYTE)V=e.RGB8UI;if(O===e.UNSIGNED_SHORT)V=e.RGB16UI;if(O===e.UNSIGNED_INT)V=e.RGB32UI;if(O===e.BYTE)V=e.RGB8I;if(O===e.SHORT)V=e.RGB16I;if(O===e.INT)V=e.RGB32I}if(_===e.RGBA_INTEGER){if(O===e.UNSIGNED_BYTE)V=e.RGBA8UI;if(O===e.UNSIGNED_SHORT)V=e.RGBA16UI;if(O===e.UNSIGNED_INT)V=e.RGBA32UI;if(O===e.BYTE)V=e.RGBA8I;if(O===e.SHORT)V=e.RGBA16I;if(O===e.INT)V=e.RGBA32I}if(_===e.RGB){if(O===e.UNSIGNED_SHORT&&oe)V=oe.RGB16_EXT;if(O===e.SHORT&&oe)V=oe.RGB16_SNORM_EXT;if(O===e.UNSIGNED_INT_5_9_9_9_REV)V=e.RGB9_E5;if(O===e.UNSIGNED_INT_10F_11F_11F_REV)V=e.R11F_G11F_B10F}if(_===e.RGBA){let Y=se?oo:$e.getTransfer(Z);if(O===e.FLOAT)V=e.RGBA32F;if(O===e.HALF_FLOAT)V=e.RGBA16F;if(O===e.UNSIGNED_BYTE)V=Y===st?e.SRGB8_ALPHA8:e.RGBA8;if(O===e.UNSIGNED_SHORT&&oe)V=oe.RGBA16_EXT;if(O===e.SHORT&&oe)V=oe.RGBA16_SNORM_EXT;if(O===e.UNSIGNED_SHORT_4_4_4_4)V=e.RGBA4;if(O===e.UNSIGNED_SHORT_5_5_5_1)V=e.RGB5_A1}if(V===e.R16F||V===e.R32F||V===e.RG16F||V===e.RG32F||V===e.RGBA16F||V===e.RGBA32F)t.get("EXT_color_buffer_float");return V}function f(b,_){let O;if(b){if(_===null||_===Xn||_===ci)O=e.DEPTH24_STENCIL8;else if(_===bn)O=e.DEPTH32F_STENCIL8;else if(_===us)O=e.DEPTH24_STENCIL8,Le("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")}else if(_===null||_===Xn||_===ci)O=e.DEPTH_COMPONENT24;else if(_===bn)O=e.DEPTH_COMPONENT32F;else if(_===us)O=e.DEPTH_COMPONENT16;return O}function y(b,_){if(A(b)===!0||b.isFramebufferTexture&&b.minFilter!==$t&&b.minFilter!==zt)return Math.log2(Math.max(_.width,_.height))+1;else if(b.mipmaps.length>0)return b.mipmaps.length;else if(b.isCompressedTexture&&Array.isArray(b.image))return _.mipmaps.length;else return 1}function C(b){let _=new WeakRef(b);i.get(b).__ref=_,v.add(_),S.register(b,_,_)}function F(b){let _=i.get(b).__ref;if(_===void 0)return;v.delete(_),S.unregister(_)}function L(b){N(b.target)}function H(b){U(b.target)}function N(b){if(b.removeEventListener("dispose",L),F(b),Q(b),b.isVideoTexture)h.delete(b);if(b.isHTMLTexture)u.delete(b)}function U(b){b.removeEventListener("dispose",H),F(b),te(b)}function q(){for(let b of v){let _=b.deref();if(_===void 0)continue;if(_.isRenderTarget===!0)U(_);else N(_)}v.clear(),u.clear()}function Q(b){let _=i.get(b);if(_.__webglInit===void 0)return;let O=b.source,ee=m.get(O);if(ee){let Z=ee[_.__cacheKey];if(Z.usedTimes--,Z.usedTimes===0)k(b);if(Object.keys(ee).length===0)m.delete(O)}i.remove(b)}function k(b){let _=i.get(b);e.deleteTexture(_.__webglTexture);let O=b.source,ee=m.get(O);delete ee[_.__cacheKey],a.memory.textures--}function te(b){let _=i.get(b);if(_.__depthDisposeCallback)_.__depthDisposeCallback();let O=b.depthTexture;if(O&&O.renderTarget===b)N(O);if(b.isWebGLCubeRenderTarget)for(let Z=0;Z<6;Z++){if(Array.isArray(_.__webglFramebuffer[Z]))for(let se=0;se<_.__webglFramebuffer[Z].length;se++)e.deleteFramebuffer(_.__webglFramebuffer[Z][se]);else e.deleteFramebuffer(_.__webglFramebuffer[Z]);if(_.__webglDepthbuffer)e.deleteRenderbuffer(_.__webglDepthbuffer[Z])}else{if(Array.isArray(_.__webglFramebuffer))for(let Z=0;Z<_.__webglFramebuffer.length;Z++)e.deleteFramebuffer(_.__webglFramebuffer[Z]);else e.deleteFramebuffer(_.__webglFramebuffer);if(_.__webglDepthbuffer)e.deleteRenderbuffer(_.__webglDepthbuffer);if(_.__webglMultisampledFramebuffer)e.deleteFramebuffer(_.__webglMultisampledFramebuffer);if(_.__webglColorRenderbuffer){for(let Z=0;Z<_.__webglColorRenderbuffer.length;Z++)if(_.__webglColorRenderbuffer[Z])e.deleteRenderbuffer(_.__webglColorRenderbuffer[Z])}if(_.__webglDepthRenderbuffer)e.deleteRenderbuffer(_.__webglDepthRenderbuffer)}let ee=b.textures;for(let Z=0,se=ee.length;Z<se;Z++){let oe=i.get(ee[Z]);if(oe.__webglTexture)e.deleteTexture(oe.__webglTexture),a.memory.textures--;i.remove(ee[Z])}i.remove(b)}let X=0;function j(){X=0}function Se(){return X}function _e(b){X=b}function J(){let b=X;if(b>=s.maxTextures)Le("WebGLTextures: Trying to use "+(b+1)+" texture units while this GPU supports only "+s.maxTextures);return X+=1,b}function ne(b){let _=[];return _.push(b.wrapS),_.push(b.wrapT),_.push(b.wrapR||0),_.push(b.magFilter),_.push(b.minFilter),_.push(b.anisotropy),_.push(b.internalFormat),_.push(b.format),_.push(b.type),_.push(b.generateMipmaps),_.push(b.mipmapsAutoUpdate),_.push(b.premultiplyAlpha),_.push(b.flipY),_.push(b.unpackAlignment),_.push(b.colorSpace),_.join()}function ye(b,_){let O=i.get(b);if(b.isVideoTexture)Ie(b);if(b.isRenderTargetTexture===!1&&b.isExternalTexture!==!0&&b.version>0&&O.__version!==b.version){let ee=b.image;if(ee===null)Le("WebGLRenderer: Texture marked for update but no image data found.");else if(ee.complete===!1)Le("WebGLRenderer: Texture marked for update but image is incomplete");else{wt(O,b,_);return}}else if(b.isExternalTexture)O.__webglTexture=b.sourceTexture?b.sourceTexture:null;n.bindTexture(e.TEXTURE_2D,O.__webglTexture,e.TEXTURE0+_)}function Re(b,_){let O=i.get(b);if(b.isRenderTargetTexture===!1&&b.version>0&&O.__version!==b.version){wt(O,b,_);return}else if(b.isExternalTexture)O.__webglTexture=b.sourceTexture?b.sourceTexture:null;n.bindTexture(e.TEXTURE_2D_ARRAY,O.__webglTexture,e.TEXTURE0+_)}function Ce(b,_){let O=i.get(b);if(b.isRenderTargetTexture===!1&&b.version>0&&O.__version!==b.version){wt(O,b,_);return}n.bindTexture(e.TEXTURE_3D,O.__webglTexture,e.TEXTURE0+_)}function be(b,_){let O=i.get(b);if(b.version>0&&O.__version!==b.version){sn(O,b,_);return}n.bindTexture(e.TEXTURE_CUBE_MAP,O.__webglTexture,e.TEXTURE0+_)}let Qe={[sr]:e.REPEAT,[rr]:e.CLAMP_TO_EDGE,[ih]:e.MIRRORED_REPEAT},We={[$t]:e.NEAREST,[ar]:e.NEAREST_MIPMAP_NEAREST,[Sa]:e.NEAREST_MIPMAP_LINEAR,[zt]:e.LINEAR,[sh]:e.LINEAR_MIPMAP_NEAREST,[Wi]:e.LINEAR_MIPMAP_LINEAR},Oe={[fh]:e.NEVER,[ho]:e.ALWAYS,[ph]:e.LESS,[lo]:e.LEQUAL,[mh]:e.EQUAL,[co]:e.GEQUAL,[gh]:e.GREATER,[_h]:e.NOTEQUAL};function ot(b,_){let{magFilter:O,minFilter:ee}=_;if(_.type===bn&&_.format!==hi&&_.format!==Nn&&t.has("OES_texture_float_linear")===!1){if(O!==$t||ee!==$t&&ee!==ar)Qt("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering.");O=$t,ee=ee!==$t&&ee!==zt&&_.mipmaps.length>0?ar:$t}if(e.texParameteri(b,e.TEXTURE_WRAP_S,Qe[_.wrapS]),e.texParameteri(b,e.TEXTURE_WRAP_T,Qe[_.wrapT]),b===e.TEXTURE_3D||b===e.TEXTURE_2D_ARRAY)e.texParameteri(b,e.TEXTURE_WRAP_R,Qe[_.wrapR]);if(e.texParameteri(b,e.TEXTURE_MAG_FILTER,We[O]),e.texParameteri(b,e.TEXTURE_MIN_FILTER,We[ee]),_.compareFunction)e.texParameteri(b,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(b,e.TEXTURE_COMPARE_FUNC,Oe[_.compareFunction]);if(t.has("EXT_texture_filter_anisotropic")===!0){if(_.magFilter===$t)return;if(_.minFilter!==Sa&&_.minFilter!==Wi)return;if(_.type===bn&&t.has("OES_texture_float_linear")===!1)return;if(_.anisotropy>1||i.get(_).__currentAnisotropy){let Z=t.get("EXT_texture_filter_anisotropic");e.texParameterf(b,Z.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(_.anisotropy,s.getMaxAnisotropy())),i.get(_).__currentAnisotropy=_.anisotropy}}}function Je(b,_){let O=!1;if(b.__webglInit===void 0)b.__webglInit=!0,_.addEventListener("dispose",L),C(_);let ee=_.source,Z=m.get(ee);if(Z===void 0)Z={},m.set(ee,Z);let se=ne(_);if(se!==b.__cacheKey){if(Z[se]===void 0)Z[se]={texture:e.createTexture(),usedTimes:0},a.memory.textures++,O=!0;Z[se].usedTimes++;let oe=Z[b.__cacheKey];if(oe!==void 0){if(Z[b.__cacheKey].usedTimes--,oe.usedTimes===0)k(_)}b.__cacheKey=se,b.__webglTexture=Z[se].texture}return O}function ut(b,_,O){return Math.floor(Math.floor(b/O)/_)}function pt(b,_,O,ee){let se=b.updateRanges;if(se.length===0)n.texSubImage2D(e.TEXTURE_2D,0,0,0,_.width,_.height,O,ee,_.data);else{se.sort((Ee,R)=>Ee.start-R.start);let oe=0;for(let Ee=1;Ee<se.length;Ee++){let R=se[oe],W=se[Ee],K=R.start+R.count,ie=ut(W.start,_.width,4),de=ut(R.start,_.width,4);if(W.start<=K+1&&ie===de&&ut(W.start+W.count-1,_.width,4)===ie)R.count=Math.max(R.count,W.start+W.count-R.start);else++oe,se[oe]=W}se.length=oe+1;let V=n.getParameter(e.UNPACK_ROW_LENGTH),Y=n.getParameter(e.UNPACK_SKIP_PIXELS),ae=n.getParameter(e.UNPACK_SKIP_ROWS);n.pixelStorei(e.UNPACK_ROW_LENGTH,_.width);for(let Ee=0,R=se.length;Ee<R;Ee++){let W=se[Ee],K=Math.floor(W.start/4),ie=Math.ceil(W.count/4),de=K%_.width,pe=Math.floor(K/_.width),ge=ie,re=1;n.pixelStorei(e.UNPACK_SKIP_PIXELS,de),n.pixelStorei(e.UNPACK_SKIP_ROWS,pe),n.texSubImage2D(e.TEXTURE_2D,0,de,pe,ge,1,O,ee,_.data)}b.clearUpdateRanges(),n.pixelStorei(e.UNPACK_ROW_LENGTH,V),n.pixelStorei(e.UNPACK_SKIP_PIXELS,Y),n.pixelStorei(e.UNPACK_SKIP_ROWS,ae)}}function wt(b,_,O){let ee=e.TEXTURE_2D;if(_.isDataArrayTexture||_.isCompressedArrayTexture)ee=e.TEXTURE_2D_ARRAY;if(_.isData3DTexture)ee=e.TEXTURE_3D;let Z=Je(b,_),se=_.source;n.bindTexture(ee,b.__webglTexture,e.TEXTURE0+O);let oe=i.get(se);if(se.version!==oe.__version||Z===!0){if(n.activeTexture(e.TEXTURE0+O),(typeof ImageBitmap<"u"&&_.image instanceof ImageBitmap)===!1){let re=$e.getPrimaries($e.workingColorSpace),Be=_.colorSpace===Un?null:$e.getPrimaries(_.colorSpace),we=_.colorSpace===Un||re===Be?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,_.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,we)}n.pixelStorei(e.UNPACK_ALIGNMENT,_.unpackAlignment);let Y=w(_.image,!1,s.maxTextureSize);Y=Ue(_,Y);let ae=r.convert(_.format,_.colorSpace),Ee=r.convert(_.type),R=E(_.internalFormat,ae,Ee,_.normalized,_.colorSpace,_.isVideoTexture);ot(ee,_);let W,K=_.mipmaps,ie=_.isVideoTexture!==!0,de=oe.__version===void 0||Z===!0,pe=se.dataReady,ge=y(_,Y);if(_.isDepthTexture){if(R=f(_.format===Nn,_.type),de)if(ie)n.texStorage2D(e.TEXTURE_2D,1,R,Y.width,Y.height);else n.texImage2D(e.TEXTURE_2D,0,R,Y.width,Y.height,0,ae,Ee,null)}else if(_.isDataTexture)if(K.length>0){if(ie&&de)n.texStorage2D(e.TEXTURE_2D,ge,R,K[0].width,K[0].height);for(let re=0,Be=K.length;re<Be;re++)if(W=K[re],ie){if(pe)n.texSubImage2D(e.TEXTURE_2D,re,0,0,W.width,W.height,ae,Ee,W.data)}else n.texImage2D(e.TEXTURE_2D,re,R,W.width,W.height,0,ae,Ee,W.data);_.generateMipmaps=!1}else if(ie){if(de)n.texStorage2D(e.TEXTURE_2D,ge,R,Y.width,Y.height);if(pe)pt(_,Y,ae,Ee)}else n.texImage2D(e.TEXTURE_2D,0,R,Y.width,Y.height,0,ae,Ee,Y.data);else if(_.isCompressedTexture)if(_.isCompressedArrayTexture){if(ie&&de)n.texStorage3D(e.TEXTURE_2D_ARRAY,ge,R,K[0].width,K[0].height,Y.depth);for(let re=0,Be=K.length;re<Be;re++)if(W=K[re],_.format!==pn)if(ae!==null)if(ie){if(pe)if(_.layerUpdates.size>0){let we=Ho(W.width,W.height,_.format,_.type);for(let fe of _.layerUpdates){let He=W.data.subarray(fe*we/W.data.BYTES_PER_ELEMENT,(fe+1)*we/W.data.BYTES_PER_ELEMENT);n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,re,0,0,fe,W.width,W.height,1,ae,He)}}else n.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,re,0,0,0,W.width,W.height,Y.depth,ae,W.data)}else n.compressedTexImage3D(e.TEXTURE_2D_ARRAY,re,R,W.width,W.height,Y.depth,0,W.data,0,0);else Le("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else if(ie){if(pe)n.texSubImage3D(e.TEXTURE_2D_ARRAY,re,0,0,0,W.width,W.height,Y.depth,ae,Ee,W.data)}else n.texImage3D(e.TEXTURE_2D_ARRAY,re,R,W.width,W.height,Y.depth,0,ae,Ee,W.data);if(_.layerUpdates.size>0)_.clearLayerUpdates()}else{if(ie&&de)n.texStorage2D(e.TEXTURE_2D,ge,R,K[0].width,K[0].height);for(let re=0,Be=K.length;re<Be;re++)if(W=K[re],_.format!==pn)if(ae!==null)if(ie){if(pe)n.compressedTexSubImage2D(e.TEXTURE_2D,re,0,0,W.width,W.height,ae,W.data)}else n.compressedTexImage2D(e.TEXTURE_2D,re,R,W.width,W.height,0,W.data);else Le("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else if(ie){if(pe)n.texSubImage2D(e.TEXTURE_2D,re,0,0,W.width,W.height,ae,Ee,W.data)}else n.texImage2D(e.TEXTURE_2D,re,R,W.width,W.height,0,ae,Ee,W.data)}else if(_.isDataArrayTexture)if(ie){if(de)n.texStorage3D(e.TEXTURE_2D_ARRAY,ge,R,Y.width,Y.height,Y.depth);if(pe)if(_.layerUpdates.size>0){let re=Ho(Y.width,Y.height,_.format,_.type);for(let Be of _.layerUpdates){let we=Y.data.subarray(Be*re/Y.data.BYTES_PER_ELEMENT,(Be+1)*re/Y.data.BYTES_PER_ELEMENT);n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,Be,Y.width,Y.height,1,ae,Ee,we)}_.clearLayerUpdates()}else n.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,0,Y.width,Y.height,Y.depth,ae,Ee,Y.data)}else n.texImage3D(e.TEXTURE_2D_ARRAY,0,R,Y.width,Y.height,Y.depth,0,ae,Ee,Y.data);else if(_.isData3DTexture)if(ie){if(de)n.texStorage3D(e.TEXTURE_3D,ge,R,Y.width,Y.height,Y.depth);if(pe)n.texSubImage3D(e.TEXTURE_3D,0,0,0,0,Y.width,Y.height,Y.depth,ae,Ee,Y.data)}else n.texImage3D(e.TEXTURE_3D,0,R,Y.width,Y.height,Y.depth,0,ae,Ee,Y.data);else if(_.isFramebufferTexture){if(de)if(ie)n.texStorage2D(e.TEXTURE_2D,ge,R,Y.width,Y.height);else{let re=Y.width,Be=Y.height;for(let we=0;we<ge;we++)n.texImage2D(e.TEXTURE_2D,we,R,re,Be,0,ae,Ee,null),re>>=1,Be>>=1}}else if(_.isHTMLTexture){if(typeof e.texElementSubImage2D==="function"){let re=e.canvas;if(re.getAttribute("content")!=="drawable")re.setAttribute("content","drawable");if(!Y.hasAttribute("drawable"))Y.setAttribute("drawable","");if(Y.parentNode!==re){re.appendChild(Y),u.add(_),re.onpaint=(He)=>{let mt=He.changedElements;for(let Zt of u)if(mt.includes(Zt.image))Zt.needsUpdate=!0},re.requestPaint();return}let Be;try{Be=re.getElementImageDefaultSize(Y)}catch(He){if(He.name!=="InvalidStateError")throw He;re.requestPaint();return}let we=Math.ceil(Be.width),fe=Math.ceil(Be.height);if(we===0||fe===0)return;if(de||b.__width!==we||b.__height!==fe)n.texImage2D(e.TEXTURE_2D,0,e.RGBA8,we,fe,0,e.RGBA,e.UNSIGNED_BYTE,null),b.__width=we,b.__height=fe;e.texElementSubImage2D(e.TEXTURE_2D,0,0,0,Y,{width:we,height:fe}),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE)}}else if(K.length>0){if(ie&&de){let re=Rt(K[0]);n.texStorage2D(e.TEXTURE_2D,ge,R,re.width,re.height)}for(let re=0,Be=K.length;re<Be;re++)if(W=K[re],ie){if(pe)n.texSubImage2D(e.TEXTURE_2D,re,0,0,ae,Ee,W)}else n.texImage2D(e.TEXTURE_2D,re,R,ae,Ee,W);_.generateMipmaps=!1}else if(ie){if(de){let re=Rt(Y);n.texStorage2D(e.TEXTURE_2D,ge,R,re.width,re.height)}if(pe)n.texSubImage2D(e.TEXTURE_2D,0,0,0,ae,Ee,Y)}else n.texImage2D(e.TEXTURE_2D,0,R,ae,Ee,Y);if(A(_)&&_.mipmapsAutoUpdate===!0)M(ee);if(oe.__version=se.version,_.onUpdate)_.onUpdate(_)}b.__version=_.version}function sn(b,_,O){if(_.image.length!==6)return;let ee=Je(b,_),Z=_.source;n.bindTexture(e.TEXTURE_CUBE_MAP,b.__webglTexture,e.TEXTURE0+O);let se=i.get(Z);if(Z.version!==se.__version||ee===!0){n.activeTexture(e.TEXTURE0+O);let oe=$e.getPrimaries($e.workingColorSpace),V=_.colorSpace===Un?null:$e.getPrimaries(_.colorSpace),Y=_.colorSpace===Un||oe===V?e.NONE:e.BROWSER_DEFAULT_WEBGL;n.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,_.flipY),n.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,_.premultiplyAlpha),n.pixelStorei(e.UNPACK_ALIGNMENT,_.unpackAlignment),n.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,Y);let ae=_.isCompressedTexture||_.image[0].isCompressedTexture,Ee=_.image[0]&&_.image[0].isDataTexture,R=[];for(let fe=0;fe<6;fe++){if(!ae&&!Ee)R[fe]=w(_.image[fe],!0,s.maxCubemapSize);else R[fe]=Ee?_.image[fe].image:_.image[fe];R[fe]=Ue(_,R[fe])}let W=R[0],K=r.convert(_.format,_.colorSpace),ie=r.convert(_.type),de=E(_.internalFormat,K,ie,_.normalized,_.colorSpace),pe=_.isVideoTexture!==!0,ge=se.__version===void 0||ee===!0,re=Z.dataReady,Be=y(_,W);ot(e.TEXTURE_CUBE_MAP,_);let we;if(_.isDepthTexture){if(de=f(_.format===Nn,_.type),ge)if(pe)n.texStorage2D(e.TEXTURE_CUBE_MAP,1,de,W.width,W.height);else for(let fe=0;fe<6;fe++)n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,0,de,W.width,W.height,0,K,ie,null)}else if(ae){if(pe&&ge)n.texStorage2D(e.TEXTURE_CUBE_MAP,Be,de,W.width,W.height);for(let fe=0;fe<6;fe++){we=R[fe].mipmaps;for(let He=0;He<we.length;He++){let mt=we[He];if(_.format!==pn)if(K!==null)if(pe){if(re)n.compressedTexSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,He,0,0,mt.width,mt.height,K,mt.data)}else n.compressedTexImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,He,de,mt.width,mt.height,0,mt.data);else Le("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()");else if(pe){if(re)n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,He,0,0,mt.width,mt.height,K,ie,mt.data)}else n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,He,de,mt.width,mt.height,0,K,ie,mt.data)}}}else{if(we=_.mipmaps,pe&&ge){if(we.length>0)Be++;let fe=Rt(R[0]);n.texStorage2D(e.TEXTURE_CUBE_MAP,Be,de,fe.width,fe.height)}for(let fe=0;fe<6;fe++)if(Ee){if(pe){if(re)n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,0,0,0,R[fe].width,R[fe].height,K,ie,R[fe].data)}else n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,0,de,R[fe].width,R[fe].height,0,K,ie,R[fe].data);for(let He=0;He<we.length;He++){let Zt=we[He].image[fe].image;if(pe){if(re)n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,He+1,0,0,Zt.width,Zt.height,K,ie,Zt.data)}else n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,He+1,de,Zt.width,Zt.height,0,K,ie,Zt.data)}}else{if(pe){if(re)n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,0,0,0,K,ie,R[fe])}else n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,0,de,K,ie,R[fe]);for(let He=0;He<we.length;He++){let mt=we[He];if(pe){if(re)n.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,He+1,0,0,K,ie,mt.image[fe])}else n.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+fe,He+1,de,K,ie,mt.image[fe])}}}if(A(_)&&_.mipmapsAutoUpdate===!0)M(e.TEXTURE_CUBE_MAP);if(se.__version=Z.version,_.onUpdate)_.onUpdate(_)}b.__version=_.version}function dt(b,_,O,ee,Z,se){let oe=r.convert(O.format,O.colorSpace),V=r.convert(O.type),Y=E(O.internalFormat,oe,V,O.normalized,O.colorSpace),ae=i.get(_),Ee=i.get(O);if(Ee.__renderTarget=_,!ae.__hasExternalTextures){let R=Math.max(1,_.width>>se),W=Math.max(1,_.height>>se);if(Z===e.TEXTURE_3D||Z===e.TEXTURE_2D_ARRAY)n.texImage3D(Z,se,Y,R,W,_.depth,0,oe,V,null);else n.texImage2D(Z,se,Y,R,W,0,oe,V,null)}if(n.bindFramebuffer(e.FRAMEBUFFER,b),rt(_))o.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,ee,Z,Ee.__webglTexture,0,he(_));else if(Z===e.TEXTURE_2D||Z>=e.TEXTURE_CUBE_MAP_POSITIVE_X&&Z<=e.TEXTURE_CUBE_MAP_NEGATIVE_Z)e.framebufferTexture2D(e.FRAMEBUFFER,ee,Z,Ee.__webglTexture,se);n.bindFramebuffer(e.FRAMEBUFFER,null)}function Et(b,_,O){if(e.bindRenderbuffer(e.RENDERBUFFER,b),_.depthBuffer){let ee=_.depthTexture,Z=ee&&ee.isDepthTexture?ee.type:null,se=f(_.stencilBuffer,Z),oe=_.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;if(rt(_))o.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,he(_),se,_.width,_.height);else if(O)e.renderbufferStorageMultisample(e.RENDERBUFFER,he(_),se,_.width,_.height);else e.renderbufferStorage(e.RENDERBUFFER,se,_.width,_.height);e.framebufferRenderbuffer(e.FRAMEBUFFER,oe,e.RENDERBUFFER,b)}else{let ee=_.textures;for(let Z=0;Z<ee.length;Z++){let se=ee[Z],oe=r.convert(se.format,se.colorSpace),V=r.convert(se.type),Y=E(se.internalFormat,oe,V,se.normalized,se.colorSpace);if(rt(_))o.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,he(_),Y,_.width,_.height);else if(O)e.renderbufferStorageMultisample(e.RENDERBUFFER,he(_),Y,_.width,_.height);else e.renderbufferStorage(e.RENDERBUFFER,Y,_.width,_.height)}}e.bindRenderbuffer(e.RENDERBUFFER,null)}function Wt(b,_,O){let ee=_.isWebGLCubeRenderTarget===!0;if(n.bindFramebuffer(e.FRAMEBUFFER,b),!(_.depthTexture&&_.depthTexture.isDepthTexture))throw Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let Z=i.get(_.depthTexture);Z.__renderTarget=_;let se=ee?_.depthTexture.image[0]:_.depthTexture.image;if(!Z.__webglTexture||se.width!==_.width||se.height!==_.height)se.width=_.width,se.height=_.height,_.depthTexture.needsUpdate=!0;if(ee)be(_.depthTexture,0);else ye(_.depthTexture,0);let oe=Z.__webglTexture,V=he(_),Y=ee?e.TEXTURE_CUBE_MAP_POSITIVE_X+O:e.TEXTURE_2D,ae=_.depthTexture.format===Nn?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;if(_.depthTexture.format===hi)if(rt(_))o.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,ae,Y,oe,0,V);else e.framebufferTexture2D(e.FRAMEBUFFER,ae,Y,oe,0);else if(_.depthTexture.format===Nn)if(rt(_))o.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,ae,Y,oe,0,V);else e.framebufferTexture2D(e.FRAMEBUFFER,ae,Y,oe,0);else throw Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Ft(b){let _=i.get(b),O=b.isWebGLCubeRenderTarget===!0;if(_.__boundDepthTexture!==b.depthTexture){let ee=b.depthTexture;if(_.__depthDisposeCallback)_.__depthDisposeCallback();if(ee){let Z=()=>{delete _.__boundDepthTexture,delete _.__depthDisposeCallback,ee.removeEventListener("dispose",Z)};ee.addEventListener("dispose",Z),_.__depthDisposeCallback=Z}_.__boundDepthTexture=ee}if(b.depthTexture&&!_.__autoAllocateDepthBuffer)if(O)for(let ee=0;ee<6;ee++)Wt(_.__webglFramebuffer[ee],b,ee);else if(b.texture.mipmaps.length>0)Wt(_.__webglFramebuffer[0],b,0);else Wt(_.__webglFramebuffer,b,0);else if(O){_.__webglDepthbuffer=[];for(let ee=0;ee<6;ee++)if(n.bindFramebuffer(e.FRAMEBUFFER,_.__webglFramebuffer[ee]),_.__webglDepthbuffer[ee]===void 0)_.__webglDepthbuffer[ee]=e.createRenderbuffer(),Et(_.__webglDepthbuffer[ee],b,!1);else{let Z=b.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,se=_.__webglDepthbuffer[ee];e.bindRenderbuffer(e.RENDERBUFFER,se),e.framebufferRenderbuffer(e.FRAMEBUFFER,Z,e.RENDERBUFFER,se)}}else{if(b.texture.mipmaps.length>0)n.bindFramebuffer(e.FRAMEBUFFER,_.__webglFramebuffer[0]);else n.bindFramebuffer(e.FRAMEBUFFER,_.__webglFramebuffer);if(_.__webglDepthbuffer===void 0)_.__webglDepthbuffer=e.createRenderbuffer(),Et(_.__webglDepthbuffer,b,!1);else{let Z=b.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,se=_.__webglDepthbuffer;e.bindRenderbuffer(e.RENDERBUFFER,se),e.framebufferRenderbuffer(e.FRAMEBUFFER,Z,e.RENDERBUFFER,se)}}n.bindFramebuffer(e.FRAMEBUFFER,null)}function rn(b,_,O){let ee=i.get(b);if(_!==void 0)dt(ee.__webglFramebuffer,b,b.texture,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,0);if(O!==void 0)Ft(b)}function I(b){let _=b.texture,O=i.get(b),ee=i.get(_);b.addEventListener("dispose",H),C(b);let Z=b.textures,se=b.isWebGLCubeRenderTarget===!0,oe=Z.length>1;if(!oe){if(ee.__webglTexture===void 0)ee.__webglTexture=e.createTexture();ee.__version=_.version,a.memory.textures++}if(se){O.__webglFramebuffer=[];for(let V=0;V<6;V++)if(_.mipmaps.length>0){O.__webglFramebuffer[V]=[];for(let Y=0;Y<_.mipmaps.length;Y++)O.__webglFramebuffer[V][Y]=e.createFramebuffer()}else O.__webglFramebuffer[V]=e.createFramebuffer()}else{if(_.mipmaps.length>0){O.__webglFramebuffer=[];for(let V=0;V<_.mipmaps.length;V++)O.__webglFramebuffer[V]=e.createFramebuffer()}else O.__webglFramebuffer=e.createFramebuffer();if(oe)for(let V=0,Y=Z.length;V<Y;V++){let ae=i.get(Z[V]);if(ae.__webglTexture===void 0)ae.__webglTexture=e.createTexture(),a.memory.textures++}if(b.samples>0&&rt(b)===!1){O.__webglMultisampledFramebuffer=e.createFramebuffer(),O.__webglColorRenderbuffer=[],n.bindFramebuffer(e.FRAMEBUFFER,O.__webglMultisampledFramebuffer);for(let V=0;V<Z.length;V++){let Y=Z[V];O.__webglColorRenderbuffer[V]=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,O.__webglColorRenderbuffer[V]);let ae=r.convert(Y.format,Y.colorSpace),Ee=r.convert(Y.type),R=E(Y.internalFormat,ae,Ee,Y.normalized,Y.colorSpace,b.isXRRenderTarget===!0),W=he(b);e.renderbufferStorageMultisample(e.RENDERBUFFER,W,R,b.width,b.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+V,e.RENDERBUFFER,O.__webglColorRenderbuffer[V])}if(e.bindRenderbuffer(e.RENDERBUFFER,null),b.depthBuffer)O.__webglDepthRenderbuffer=e.createRenderbuffer(),Et(O.__webglDepthRenderbuffer,b,!0);n.bindFramebuffer(e.FRAMEBUFFER,null)}}if(se){n.bindTexture(e.TEXTURE_CUBE_MAP,ee.__webglTexture),ot(e.TEXTURE_CUBE_MAP,_);for(let V=0;V<6;V++)if(_.mipmaps.length>0)for(let Y=0;Y<_.mipmaps.length;Y++)dt(O.__webglFramebuffer[V][Y],b,_,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+V,Y);else dt(O.__webglFramebuffer[V],b,_,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+V,0);if(A(_))M(e.TEXTURE_CUBE_MAP);else if(_.mipmaps.length>0)e.texParameteri(e.TEXTURE_CUBE_MAP,e.TEXTURE_MAX_LEVEL,_.mipmaps.length-1);n.unbindTexture()}else if(oe){for(let V=0,Y=Z.length;V<Y;V++){let ae=Z[V],Ee=i.get(ae),R=e.TEXTURE_2D;if(b.isWebGL3DRenderTarget||b.isWebGLArrayRenderTarget)R=b.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY;if(n.bindTexture(R,Ee.__webglTexture),ot(R,ae),dt(O.__webglFramebuffer,b,ae,e.COLOR_ATTACHMENT0+V,R,0),A(ae))M(R)}n.unbindTexture()}else{let V=e.TEXTURE_2D;if(b.isWebGL3DRenderTarget||b.isWebGLArrayRenderTarget)V=b.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY;if(n.bindTexture(V,ee.__webglTexture),ot(V,_),_.mipmaps.length>0)for(let Y=0;Y<_.mipmaps.length;Y++)dt(O.__webglFramebuffer[Y],b,_,e.COLOR_ATTACHMENT0,V,Y);else dt(O.__webglFramebuffer,b,_,e.COLOR_ATTACHMENT0,V,0);if(A(_))M(V);else if(_.mipmaps.length>0)e.texParameteri(V,e.TEXTURE_MAX_LEVEL,_.mipmaps.length-1);n.unbindTexture()}if(b.depthBuffer)Ft(b)}function an(b){let _=b.textures;for(let O=0,ee=_.length;O<ee;O++){let Z=_[O];if(A(Z)&&Z.mipmapsAutoUpdate===!0){let se=T(b),oe=i.get(Z).__webglTexture;n.bindTexture(se,oe),M(se),n.unbindTexture()}}}let tt=[];function bt(b){if(b.samples>0){if(rt(b)===!1){let{textures:_,width:O,height:ee}=b,Z=e.COLOR_BUFFER_BIT,se=b.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,oe=i.get(b),V=_.length>1;if(V)for(let ae=0;ae<_.length;ae++)n.bindFramebuffer(e.FRAMEBUFFER,oe.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+ae,e.RENDERBUFFER,null),n.bindFramebuffer(e.FRAMEBUFFER,oe.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+ae,e.TEXTURE_2D,null,0);if(n.bindFramebuffer(e.READ_FRAMEBUFFER,oe.__webglMultisampledFramebuffer),b.texture.mipmaps.length>0)n.bindFramebuffer(e.DRAW_FRAMEBUFFER,oe.__webglFramebuffer[0]);else n.bindFramebuffer(e.DRAW_FRAMEBUFFER,oe.__webglFramebuffer);for(let ae=0;ae<_.length;ae++){if(b.resolveDepthBuffer){if(b.depthBuffer)Z|=e.DEPTH_BUFFER_BIT;if(b.stencilBuffer&&b.resolveStencilBuffer)Z|=e.STENCIL_BUFFER_BIT}if(V){e.framebufferRenderbuffer(e.READ_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.RENDERBUFFER,oe.__webglColorRenderbuffer[ae]);let Ee=i.get(_[ae]).__webglTexture;e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,Ee,0)}if(e.blitFramebuffer(0,0,O,ee,0,0,O,ee,Z,e.NEAREST),l===!0){if(tt.length=0,tt.push(e.COLOR_ATTACHMENT0+ae),b.depthBuffer&&b.storeMultisampledDepthBuffer===!1)tt.push(se);e.invalidateFramebuffer(e.READ_FRAMEBUFFER,tt)}}if(n.bindFramebuffer(e.READ_FRAMEBUFFER,null),n.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),V)for(let ae=0;ae<_.length;ae++){n.bindFramebuffer(e.FRAMEBUFFER,oe.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+ae,e.RENDERBUFFER,oe.__webglColorRenderbuffer[ae]);let Ee=i.get(_[ae]).__webglTexture;n.bindFramebuffer(e.FRAMEBUFFER,oe.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+ae,e.TEXTURE_2D,Ee,0)}n.bindFramebuffer(e.DRAW_FRAMEBUFFER,oe.__webglMultisampledFramebuffer)}else if(b.depthBuffer&&b.storeMultisampledDepthBuffer===!1&&l){let _=b.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;e.invalidateFramebuffer(e.DRAW_FRAMEBUFFER,[_])}}}function he(b){return Math.min(s.maxSamples,b.samples)}function rt(b){let _=i.get(b);return b.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&_.__useRenderToTexture!==!1}function Ie(b){let _=a.render.frame;if(h.get(b)!==_)h.set(b,_),b.update()}function Ue(b,_){let{colorSpace:O,format:ee,type:Z}=b;if(b.isCompressedTexture===!0||b.isVideoTexture===!0)return _;if(O!==ao&&O!==Un)if($e.getTransfer(O)===st){if(ee!==pn||Z!==fn)Le("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.")}else Pe("WebGLTextures: Unsupported texture color space:",O);return _}function Rt(b){if(typeof HTMLImageElement<"u"&&b instanceof HTMLImageElement)c.width=b.naturalWidth||b.width,c.height=b.naturalHeight||b.height;else if(typeof VideoFrame<"u"&&b instanceof VideoFrame)c.width=b.displayWidth,c.height=b.displayHeight;else c.width=b.width,c.height=b.height;return c}this.allocateTextureUnit=J,this.resetTextureUnits=j,this.getTextureUnits=Se,this.setTextureUnits=_e,this.setTexture2D=ye,this.setTexture2DArray=Re,this.setTexture3D=Ce,this.setTextureCube=be,this.rebindTextures=rn,this.setupRenderTarget=I,this.updateRenderTargetMipmap=an,this.updateMultisampleRenderTarget=bt,this.setupDepthRenderbuffer=Ft,this.setupFrameBufferTexture=dt,this.useMultisampledRTT=rt,this.dispose=q}function g0(e,t){function n(i,s=Un){let r,a=$e.getTransfer(s);if(i===fn)return e.UNSIGNED_BYTE;if(i===wa)return e.UNSIGNED_SHORT_4_4_4_4;if(i===Ea)return e.UNSIGNED_SHORT_5_5_5_1;if(i===oh)return e.UNSIGNED_INT_5_9_9_9_REV;if(i===lh)return e.UNSIGNED_INT_10F_11F_11F_REV;if(i===rh)return e.BYTE;if(i===ah)return e.SHORT;if(i===us)return e.UNSIGNED_SHORT;if(i===Ma)return e.INT;if(i===Xn)return e.UNSIGNED_INT;if(i===bn)return e.FLOAT;if(i===en)return e.HALF_FLOAT;if(i===ch)return e.ALPHA;if(i===hh)return e.RGB;if(i===pn)return e.RGBA;if(i===hi)return e.DEPTH_COMPONENT;if(i===Nn)return e.DEPTH_STENCIL;if(i===uh)return e.RED;if(i===Ta)return e.RED_INTEGER;if(i===ui)return e.RG;if(i===Aa)return e.RG_INTEGER;if(i===Ra)return e.RGBA_INTEGER;if(i===or||i===lr||i===cr||i===hr)if(a===st)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===or)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===lr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===cr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===hr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===or)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===lr)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===cr)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===hr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===Ca||i===Pa||i===La||i===Ia)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===Ca)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===Pa)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===La)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Ia)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===Da||i===Na||i===Ua||i===Fa||i===Oa||i===ur||i===Ba)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(i===Da||i===Na)return a===st?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===Ua)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===Fa)return r.COMPRESSED_R11_EAC;if(i===Oa)return r.COMPRESSED_SIGNED_R11_EAC;if(i===ur)return r.COMPRESSED_RG11_EAC;if(i===Ba)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===ka||i===za||i===Ha||i===Ga||i===Va||i===Wa||i===Xa||i===qa||i===Ya||i===$a||i===Za||i===Ja||i===Ka||i===ja)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(i===ka)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===za)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===Ha)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Ga)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===Va)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Wa)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Xa)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===qa)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Ya)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===$a)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===Za)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===Ja)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Ka)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===ja)return a===st?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Qa||i===eo||i===to)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(i===Qa)return a===st?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===eo)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===to)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===no||i===io||i===dr||i===so)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(i===no)return r.COMPRESSED_RED_RGTC1_EXT;if(i===io)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===dr)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===so)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;if(i===ci)return e.UNSIGNED_INT_24_8;return e[i]!==void 0?e[i]:null}return{convert:n}}var _0=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,x0=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class fu{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new Mr(e.texture);if(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)this.depthNear=e.depthNear,this.depthFar=e.depthFar;this.texture=n}}getMesh(e){if(this.texture!==null){if(this.mesh===null){let t=e.cameras[0].viewport,n=new mn({vertexShader:_0,fragmentShader:x0,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Nt(new pi(20,20),n)}}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class pu extends Sn{constructor(e,t){super();let n=this,i=null,s=1,r=null,a="local-floor",o=1,l=null,c=null,h=null,u=null,d=null,m=null,v=typeof XRWebGLBinding<"u",S=new fu,p={},g=t.getContextAttributes(),w=null,A=null,M=[],T=[],E=new Ae,f=null,y=null,C=new kt;C.viewport=new it;let F=new kt;F.viewport=new it;let L=[C,F],H=new Bo,N=null,U=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(J){let ne=M[J];if(ne===void 0)ne=new ps,M[J]=ne;return ne.getTargetRaySpace()},this.getControllerGrip=function(J){let ne=M[J];if(ne===void 0)ne=new ps,M[J]=ne;return ne.getGripSpace()},this.getHand=function(J){let ne=M[J];if(ne===void 0)ne=new ps,M[J]=ne;return ne.getHandSpace()};function q(J){let ne=T.indexOf(J.inputSource);if(ne===-1)return;let ye=M[ne];if(ye!==void 0)ye.update(J.inputSource,J.frame,l||r),ye.dispatchEvent({type:J.type,data:J.inputSource})}function Q(){i.removeEventListener("select",q),i.removeEventListener("selectstart",q),i.removeEventListener("selectend",q),i.removeEventListener("squeeze",q),i.removeEventListener("squeezestart",q),i.removeEventListener("squeezeend",q),i.removeEventListener("end",Q),i.removeEventListener("inputsourceschange",k);for(let J=0;J<M.length;J++){let ne=T[J];if(ne===null)continue;T[J]=null,M[J].disconnect(ne)}N=null,U=null,S.reset();for(let J in p)delete p[J];if(e.setRenderTarget(w),d=null,u=null,h=null,i=null,A=null,_e.stop(),n.isPresenting=!1,e.setPixelRatio(f),e.setSize(E.width,E.height,!1),y!==null){let J=y.camera;J.fov=y.fov,J.zoom=y.zoom,J.updateProjectionMatrix(),y=null}n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(J){if(s=J,n.isPresenting===!0)Le("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(J){if(a=J,n.isPresenting===!0)Le("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return l||r},this.setReferenceSpace=function(J){l=J},this.getBaseLayer=function(){return u!==null?u:d},this.getBinding=function(){if(h===null&&v)h=new XRWebGLBinding(i,t);return h},this.getFrame=function(){return m},this.getSession=function(){return i},this.setSession=async function(J){if(i=J,i!==null){if(w=e.getRenderTarget(),i.addEventListener("select",q),i.addEventListener("selectstart",q),i.addEventListener("selectend",q),i.addEventListener("squeeze",q),i.addEventListener("squeezestart",q),i.addEventListener("squeezeend",q),i.addEventListener("end",Q),i.addEventListener("inputsourceschange",k),g.xrCompatible!==!0)await t.makeXRCompatible();if(f=e.getPixelRatio(),e.getSize(E),!(v&&("createProjectionLayer"in XRWebGLBinding.prototype))){let ye={antialias:g.antialias,alpha:!0,depth:g.depth,stencil:g.stencil,framebufferScaleFactor:s};d=new XRWebGLLayer(i,t,ye),i.updateRenderState({baseLayer:d}),e.setPixelRatio(1),e.setSize(d.framebufferWidth,d.framebufferHeight,!1),A=new tn(d.framebufferWidth,d.framebufferHeight,{format:pn,type:fn,colorSpace:e.outputColorSpace,stencilBuffer:g.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let ye=null,Re=null,Ce=null;if(g.depth)Ce=g.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,ye=g.stencil?Nn:hi,Re=g.stencil?ci:Xn;let be={colorFormat:t.RGBA8,depthFormat:Ce,scaleFactor:s};h=this.getBinding(),u=h.createProjectionLayer(be),i.updateRenderState({layers:[u]}),e.setPixelRatio(1),e.setSize(u.textureWidth,u.textureHeight,!1),A=new tn(u.textureWidth,u.textureHeight,{format:pn,type:fn,depthTexture:new qn(u.textureWidth,u.textureHeight,Re,void 0,void 0,void 0,void 0,void 0,void 0,ye),stencilBuffer:g.stencil,colorSpace:e.outputColorSpace,samples:g.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}A.isXRRenderTarget=!0,this.setFoveation(o),l=null,r=await i.requestReferenceSpace(a),_e.setContext(i),_e.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(i!==null)return i.environmentBlendMode},this.getDepthTexture=function(){return S.getDepthTexture()};function k(J){for(let ne=0;ne<J.removed.length;ne++){let ye=J.removed[ne],Re=T.indexOf(ye);if(Re>=0)T[Re]=null,M[Re].disconnect(ye)}for(let ne=0;ne<J.added.length;ne++){let ye=J.added[ne],Re=T.indexOf(ye);if(Re===-1){for(let be=0;be<M.length;be++)if(be>=T.length){T.push(ye),Re=be;break}else if(T[be]===null){T[be]=ye,Re=be;break}if(Re===-1)break}let Ce=M[Re];if(Ce)Ce.connect(ye)}}function te(J,ne){if(ne===null)J.matrixWorld.copy(J.matrix);else J.matrixWorld.multiplyMatrices(ne.matrixWorld,J.matrix);J.matrixWorldInverse.copy(J.matrixWorld).invert()}this.updateCamera=function(J){if(i===null)return;let{near:ne,far:ye}=J;if(S.texture!==null){if(S.depthNear>0)ne=S.depthNear;if(S.depthFar>0)ye=S.depthFar}if(H.near=F.near=C.near=ne,H.far=F.far=C.far=ye,N!==H.near||U!==H.far)i.updateRenderState({depthNear:H.near,depthFar:H.far}),N=H.near,U=H.far;H.layers.mask=J.layers.mask|6,C.layers.mask=H.layers.mask&-5,F.layers.mask=H.layers.mask&-3;let Re=J.parent,Ce=H.cameras;te(H,Re);for(let be=0;be<Ce.length;be++)te(Ce[be],Re);if(H.projectionMatrix.copy(C.projectionMatrix),H.projectionMatrixInverse.copy(C.projectionMatrixInverse),y===null&&J.isPerspectiveCamera)y={camera:J,fov:J.fov,zoom:J.zoom};X(J,H,Re)};function X(J,ne,ye){if(ye===null)J.matrix.copy(ne.matrixWorld);else J.matrix.copy(ye.matrixWorld),J.matrix.invert(),J.matrix.multiply(ne.matrixWorld);if(J.matrix.decompose(J.position,J.quaternion,J.scale),J.updateMatrixWorld(!0),J.projectionMatrix.copy(ne.projectionMatrix),J.projectionMatrixInverse.copy(ne.projectionMatrixInverse),J.isPerspectiveCamera)J.fov=zi*2*Math.atan(1/J.projectionMatrix.elements[5]),J.zoom=1}this.getCamera=function(){return H},this.getFoveation=function(){if(u===null&&d===null)return;return o},this.setFoveation=function(J){if(o=J,u!==null)u.fixedFoveation=J;if(d!==null&&d.fixedFoveation!==void 0)d.fixedFoveation=J},this.hasDepthSensing=function(){return S.texture!==null},this.getDepthSensingMesh=function(){return S.getMesh(H)},this.getCameraTexture=function(J){return p[J]};let j=null;function Se(J,ne){if(c=ne.getViewerPose(l||r),m=ne,c!==null){let ye=c.views;if(d!==null)e.setRenderTargetFramebuffer(A,d.framebuffer),e.setRenderTarget(A);let Re=!1;if(ye.length!==H.cameras.length)H.cameras.length=0,Re=!0;for(let We=0;We<ye.length;We++){let Oe=ye[We],ot=null;if(d!==null)ot=d.getViewport(Oe);else{let ut=h.getViewSubImage(u,Oe);if(ot=ut.viewport,We===0)e.setRenderTargetTextures(A,ut.colorTexture,ut.depthStencilTexture),e.setRenderTarget(A)}let Je=L[We];if(Je===void 0)Je=new kt,Je.layers.enable(We),Je.viewport=new it,L[We]=Je;if(Je.matrix.fromArray(Oe.transform.matrix),Je.matrix.decompose(Je.position,Je.quaternion,Je.scale),Je.projectionMatrix.fromArray(Oe.projectionMatrix),Je.projectionMatrixInverse.copy(Je.projectionMatrix).invert(),Je.viewport.set(ot.x,ot.y,ot.width,ot.height),We===0)H.matrix.copy(Je.matrix),H.matrix.decompose(H.position,H.quaternion,H.scale);if(Re===!0)H.cameras.push(Je)}let Ce=i.enabledFeatures;if(Ce&&Ce.includes("depth-sensing")&&i.depthUsage=="gpu-optimized"&&v){h=n.getBinding();let We=h.getDepthInformation(ye[0]);if(We&&We.isValid&&We.texture)S.init(We,i.renderState)}if(Ce&&Ce.includes("camera-access")&&v){e.state.unbindTexture(),h=n.getBinding();for(let We=0;We<ye.length;We++){let Oe=ye[We].camera;if(Oe){let ot=p[Oe];if(!ot)ot=new Mr,p[Oe]=ot;let Je=h.getCameraImage(Oe);ot.sourceTexture=Je}}}}for(let ye=0;ye<M.length;ye++){let Re=T[ye],Ce=M[ye];if(Re!==null&&Ce!==void 0)Ce.update(Re,ne,l||r)}if(j)j(J,ne);if(ne.detectedPlanes)n.dispatchEvent({type:"planesdetected",data:ne});m=null}let _e=new Kh;_e.setAnimationLoop(Se),this.setAnimationLoop=function(J){j=J},this.dispose=function(){}}}var v0=new ct,mu=new Ne;mu.set(-1,0,0,0,1,0,0,0,1);function y0(e,t){function n(p,g){if(p.matrixAutoUpdate===!0)p.updateMatrix();g.value.copy(p.matrix)}function i(p,g){if(g.color.getRGB(p.fogColor.value,So(e)),g.isFog)p.fogNear.value=g.near,p.fogFar.value=g.far;else if(g.isFogExp2)p.fogDensity.value=g.density}function s(p,g,w,A,M){if(g.isNodeMaterial)g.uniformsNeedUpdate=!1;else if(g.isMeshBasicMaterial)r(p,g);else if(g.isMeshLambertMaterial){if(r(p,g),g.envMap)p.envMapIntensity.value=g.envMapIntensity}else if(g.isMeshToonMaterial)r(p,g),u(p,g);else if(g.isMeshPhongMaterial){if(r(p,g),h(p,g),g.envMap)p.envMapIntensity.value=g.envMapIntensity}else if(g.isMeshStandardMaterial){if(r(p,g),d(p,g),g.isMeshPhysicalMaterial)m(p,g,M)}else if(g.isMeshMatcapMaterial)r(p,g),v(p,g);else if(g.isMeshDepthMaterial)r(p,g);else if(g.isMeshDistanceMaterial)r(p,g),S(p,g);else if(g.isMeshNormalMaterial)r(p,g);else if(g.isLineBasicMaterial){if(a(p,g),g.isLineDashedMaterial)o(p,g)}else if(g.isPointsMaterial)l(p,g,w,A);else if(g.isSpriteMaterial)c(p,g);else if(g.isShadowMaterial)p.color.value.copy(g.color),p.opacity.value=g.opacity;else if(g.isShaderMaterial)g.uniformsNeedUpdate=!1}function r(p,g){if(p.opacity.value=g.opacity,g.color)p.diffuse.value.copy(g.color);if(g.emissive)p.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity);if(g.map)p.map.value=g.map,n(g.map,p.mapTransform);if(g.alphaMap)p.alphaMap.value=g.alphaMap,n(g.alphaMap,p.alphaMapTransform);if(g.bumpMap){if(p.bumpMap.value=g.bumpMap,n(g.bumpMap,p.bumpMapTransform),p.bumpScale.value=g.bumpScale,g.side===Dt)p.bumpScale.value*=-1}if(g.normalMap){if(p.normalMap.value=g.normalMap,n(g.normalMap,p.normalMapTransform),p.normalScale.value.copy(g.normalScale),g.side===Dt)p.normalScale.value.negate()}if(g.displacementMap)p.displacementMap.value=g.displacementMap,n(g.displacementMap,p.displacementMapTransform),p.displacementScale.value=g.displacementScale,p.displacementBias.value=g.displacementBias;if(g.emissiveMap)p.emissiveMap.value=g.emissiveMap,n(g.emissiveMap,p.emissiveMapTransform);if(g.specularMap)p.specularMap.value=g.specularMap,n(g.specularMap,p.specularMapTransform);if(g.alphaTest>0)p.alphaTest.value=g.alphaTest;let w=t.get(g),{envMap:A,envMapRotation:M}=w;if(A){if(p.envMap.value=A,p.envMapRotation.value.setFromMatrix4(v0.makeRotationFromEuler(M)).transpose(),A.isCubeTexture&&A.isRenderTargetTexture===!1)p.envMapRotation.value.premultiply(mu);p.reflectivity.value=g.reflectivity,p.ior.value=g.ior,p.refractionRatio.value=g.refractionRatio}if(g.lightMap)p.lightMap.value=g.lightMap,p.lightMapIntensity.value=g.lightMapIntensity,n(g.lightMap,p.lightMapTransform);if(g.aoMap)p.aoMap.value=g.aoMap,p.aoMapIntensity.value=g.aoMapIntensity,n(g.aoMap,p.aoMapTransform)}function a(p,g){if(p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,g.map)p.map.value=g.map,n(g.map,p.mapTransform)}function o(p,g){p.dashSize.value=g.dashSize,p.totalSize.value=g.dashSize+g.gapSize,p.scale.value=g.scale}function l(p,g,w,A){if(p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,p.size.value=g.size*w,p.scale.value=A*0.5,g.map)p.map.value=g.map,n(g.map,p.uvTransform);if(g.alphaMap)p.alphaMap.value=g.alphaMap,n(g.alphaMap,p.alphaMapTransform);if(g.alphaTest>0)p.alphaTest.value=g.alphaTest}function c(p,g){if(p.diffuse.value.copy(g.color),p.opacity.value=g.opacity,p.rotation.value=g.rotation,g.map)p.map.value=g.map,n(g.map,p.mapTransform);if(g.alphaMap)p.alphaMap.value=g.alphaMap,n(g.alphaMap,p.alphaMapTransform);if(g.alphaTest>0)p.alphaTest.value=g.alphaTest}function h(p,g){p.specular.value.copy(g.specular),p.shininess.value=Math.max(g.shininess,0.0001)}function u(p,g){if(g.gradientMap)p.gradientMap.value=g.gradientMap}function d(p,g){if(p.metalness.value=g.metalness,g.metalnessMap)p.metalnessMap.value=g.metalnessMap,n(g.metalnessMap,p.metalnessMapTransform);if(p.roughness.value=g.roughness,g.roughnessMap)p.roughnessMap.value=g.roughnessMap,n(g.roughnessMap,p.roughnessMapTransform);if(g.envMap)p.envMapIntensity.value=g.envMapIntensity}function m(p,g,w){if(p.ior.value=g.ior,g.diffuseRoughness>0){if(p.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap)p.diffuseRoughnessMap.value=g.diffuseRoughnessMap,n(g.diffuseRoughnessMap,p.diffuseRoughnessMapTransform)}if(g.sheen>0){if(p.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),p.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap)p.sheenColorMap.value=g.sheenColorMap,n(g.sheenColorMap,p.sheenColorMapTransform);if(g.sheenRoughnessMap)p.sheenRoughnessMap.value=g.sheenRoughnessMap,n(g.sheenRoughnessMap,p.sheenRoughnessMapTransform)}if(g.clearcoat>0){if(p.clearcoat.value=g.clearcoat,p.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap)p.clearcoatMap.value=g.clearcoatMap,n(g.clearcoatMap,p.clearcoatMapTransform);if(g.clearcoatRoughnessMap)p.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,n(g.clearcoatRoughnessMap,p.clearcoatRoughnessMapTransform);if(g.clearcoatNormalMap){if(p.clearcoatNormalMap.value=g.clearcoatNormalMap,n(g.clearcoatNormalMap,p.clearcoatNormalMapTransform),p.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===Dt)p.clearcoatNormalScale.value.negate()}}if(g.dispersion>0)p.dispersion.value=g.dispersion;if(g.retroreflectivity>0)p.retroreflectivity.value=g.retroreflectivity;if(g.iridescence>0){if(p.iridescence.value=g.iridescence,p.iridescenceIOR.value=g.iridescenceIOR,p.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,p.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap)p.iridescenceMap.value=g.iridescenceMap,n(g.iridescenceMap,p.iridescenceMapTransform);if(g.iridescenceThicknessMap)p.iridescenceThicknessMap.value=g.iridescenceThicknessMap,n(g.iridescenceThicknessMap,p.iridescenceThicknessMapTransform)}if(g.transmission>0){if(p.transmission.value=g.transmission,p.transmissionSamplerMap.value=w.texture,p.transmissionSamplerSize.value.set(w.width,w.height),g.transmissionMap)p.transmissionMap.value=g.transmissionMap,n(g.transmissionMap,p.transmissionMapTransform);if(p.thickness.value=g.thickness,g.thicknessMap)p.thicknessMap.value=g.thicknessMap,n(g.thicknessMap,p.thicknessMapTransform);p.attenuationDistance.value=g.attenuationDistance,p.attenuationColor.value.copy(g.attenuationColor)}if(g.anisotropy>0){if(p.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap)p.anisotropyMap.value=g.anisotropyMap,n(g.anisotropyMap,p.anisotropyMapTransform)}if(p.specularIntensity.value=g.specularIntensity,p.specularColor.value.copy(g.specularColor),g.specularColorMap)p.specularColorMap.value=g.specularColorMap,n(g.specularColorMap,p.specularColorMapTransform);if(g.specularIntensityMap)p.specularIntensityMap.value=g.specularIntensityMap,n(g.specularIntensityMap,p.specularIntensityMapTransform)}function v(p,g){if(g.matcap)p.matcap.value=g.matcap}function S(p,g){let w=t.get(g).light;p.referencePosition.value.setFromMatrixPosition(w.matrixWorld),p.nearDistance.value=w.shadow.camera.near,p.farDistance.value=w.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function b0(e,t,n,i){let s={},r={};function a(w,A){let M=A.program;i.uniformBlockBinding(w,M,s[w.id])}function o(w,A){let M=s[w.id];if(M===void 0)v(w),M=l(w),s[w.id]=M,w.addEventListener("dispose",p);let T=A.program;i.updateUBOMapping(w,T);let E=t.render.frame;if(r[w.id]!==E)c(w),r[w.id]=E}function l(w){let A=e.createBuffer(),{__size:M,usage:T}=w;return e.bindBuffer(e.UNIFORM_BUFFER,A),e.bufferData(e.UNIFORM_BUFFER,M,T),e.bindBuffer(e.UNIFORM_BUFFER,null),A}function c(w){let A=s[w.id],{uniforms:M,__cache:T}=w;e.bindBuffer(e.UNIFORM_BUFFER,A);for(let E=0,f=M.length;E<f;E++){let y=M[E];if(Array.isArray(y))for(let C=0,F=y.length;C<F;C++)h(y[C],E,C,T);else h(y,E,0,T)}e.bindBuffer(e.UNIFORM_BUFFER,null)}function h(w,A,M,T){if(d(w,A,M,T)===!0){let{__offset:E,value:f}=w;if(Array.isArray(f)){let y=0;for(let C=0;C<f.length;C++){let F=f[C],L=S(F,!0);u(F,w.__data,y),y+=L.storage/Float32Array.BYTES_PER_ELEMENT}}else u(f,w.__data,0);e.bufferSubData(e.UNIFORM_BUFFER,E,w.__data)}}function u(w,A,M){if(typeof w==="number"||typeof w==="boolean")A[M]=w;else if(w.isMatrix3)A[M]=w.elements[0],A[M+1]=w.elements[1],A[M+2]=w.elements[2],A[M+3]=0,A[M+4]=w.elements[3],A[M+5]=w.elements[4],A[M+6]=w.elements[5],A[M+7]=0,A[M+8]=w.elements[6],A[M+9]=w.elements[7],A[M+10]=w.elements[8],A[M+11]=0;else if(ArrayBuffer.isView(w))A.set(w.subarray(0,A.length-M),M);else w.toArray(A,M)}function d(w,A,M,T){let E=w.value,f=A+"_"+M;if(Array.isArray(E)){if(T[f]===void 0)T[f]=[];let y=T[f],C=!1;for(let F=0;F<E.length;F++)if(m(E[F],y,F)===!0)C=!0;return C}return m(E,T,f)}function m(w,A,M){if(A[M]===void 0){if(typeof w==="number"||typeof w==="boolean")A[M]=w;else if(ArrayBuffer.isView(w))A[M]=w.slice();else A[M]=w.clone();return!0}else{let T=A[M];if(typeof w==="number"||typeof w==="boolean"){if(T!==w)return A[M]=w,!0}else if(ArrayBuffer.isView(w))return!0;else if(T.equals(w)===!1)return T.copy(w),!0}return!1}function v(w){let A=w.uniforms,M=0,T=16;for(let f=0,y=A.length;f<y;f++){let C=Array.isArray(A[f])?A[f]:[A[f]];for(let F=0,L=C.length;F<L;F++){let H=C[F],N=Array.isArray(H.value)?H.value:[H.value],U=Array.isArray(A[f])||Array.isArray(H.value),q=M;for(let k=0,te=N.length;k<te;k++){let X=N[k],j=S(X,U),Se=M%T,_e=Se%j.boundary,J=Se+_e;if(M+=_e,J!==0&&T-J<j.storage)M+=T-J;if(k===0)q=M;M+=j.storage}let Q=H.type==="int"?Int32Array:H.type==="uint"?Uint32Array:Float32Array;H.__data=new Q((M-q)/Float32Array.BYTES_PER_ELEMENT),H.__offset=q}}let E=M%T;if(E>0)M+=T-E;return w.__size=M,w.__cache={},this}function S(w,A){let M={boundary:0,storage:0};if(typeof w==="number"||typeof w==="boolean")M.boundary=4,M.storage=4;else if(w.isVector2)M.boundary=8,M.storage=8;else if(w.isVector3||w.isColor)M.boundary=16,M.storage=12;else if(w.isVector4)M.boundary=16,M.storage=16;else if(w.isMatrix3)M.boundary=16,M.storage=48;else if(w.isMatrix4)M.boundary=16,M.storage=64;else if(w.isTexture)Le("WebGLRenderer: Texture samplers can not be part of an uniforms group.");else if(ArrayBuffer.isView(w))M.boundary=16,M.storage=w.byteLength;else Le("WebGLRenderer: Unsupported uniform value type.",w);if(A===!0)M.boundary=16,M.storage=Math.ceil(M.storage/16)*16;return M}function p(w){let A=w.target;A.removeEventListener("dispose",p),e.deleteBuffer(s[A.id]),delete s[A.id],delete r[A.id]}function g(){for(let w in s)e.deleteBuffer(s[w]);s={},r={}}return{bind:a,update:o,dispose:g}}var S0=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),wn=null;function M0(){if(wn===null)wn=new qi(S0,16,16,ui,en),wn.name="DFG_LUT",wn.minFilter=zt,wn.magFilter=zt,wn.wrapS=rr,wn.wrapT=rr,wn.generateMipmaps=!1,wn.needsUpdate=!0;return wn}class qo{constructor(e={}){let{canvas:t=xh(),context:n=null,depth:i=!0,stencil:s=!1,alpha:r=!1,antialias:a=!1,premultipliedAlpha:o=!0,preserveDrawingBuffer:l=!1,powerPreference:c="default",failIfMajorPerformanceCaveat:h=!1,reversedDepthBuffer:u=!1,outputBufferType:d=fn}=e;this.isWebGLRenderer=!0;let m;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");m=n.getContextAttributes().alpha}else m=r;let v=d,S=new Set([Ra,Aa,Ta]),p=new Set([fn,Xn,us,ci,wa,Ea]),g=new Uint32Array(4),w=new Int32Array(4),A={textures:[],min:[],max:[],resolution:[],intensity:[]},M=null,T=null,E=[],f=[],y=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=yn,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let C=this,F=!1,L=null,H=null,N=null,U=null;this._outputColorSpace=fr;let q=0,Q=0,k=null,te=-1,X=null,j=new it,Se=new it,_e=null,J=new Fe(0),ne=0,{width:ye,height:Re}=t,Ce=1,be=null,Qe=null,We=new it(0,0,ye,Re),Oe=new it(0,0,ye,Re),ot=!1,Je=new si,ut=new vr,pt=!1,wt=!1,sn=new ct,dt=new D,Et=new it,Wt={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Ft=!1;function rn(){return k===null?Ce:1}let I=n;function an(x,P){return t.getContext(x,P)}let tt,bt,he,rt,Ie,Ue,Rt,b,_,O,ee,Z,se,oe,V,Y,ae,Ee,R,W,K,ie,de;try{let x={alpha:!0,depth:i,stencil:s,antialias:a,premultipliedAlpha:o,preserveDrawingBuffer:l,powerPreference:c,failIfMajorPerformanceCaveat:h};if("setAttribute"in t)t.setAttribute("data-engine",`three.js r${Mc}`);if(t.addEventListener("webglcontextlost",re,!1),t.addEventListener("webglcontextrestored",Be,!1),t.addEventListener("webglcontextcreationerror",we,!1),I===null){if(I=an("webgl2",x),I===null)if(an("webgl2"))throw Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.");else throw Error("THREE.WebGLRenderer: Error creating WebGL context.")}pe()}catch(x){throw t.removeEventListener("webglcontextlost",re,!1),t.removeEventListener("webglcontextrestored",Be,!1),t.removeEventListener("webglcontextcreationerror",we,!1),Pe("WebGLRenderer: "+x.message),x}function pe(){if(tt=new Nm(I),tt.init(),K=new g0(I,tt),bt=new Mm(I,tt,e,K),he=new p0(I,tt),bt.reversedDepthBuffer&&u)he.buffers.depth.setReversed(!0);H=I.createFramebuffer(),N=I.createFramebuffer(),U=I.createFramebuffer(),rt=new Om(I),Ie=new e0,Ue=new m0(I,tt,he,Ie,bt,K,rt),Rt=new Dm(C),b=new Ud(I),ie=new bm(I,b),_=new Um(I,b,rt,ie),O=new km(I,_,b,ie,rt),Ee=new Bm(I,bt,Ue),V=new wm(Ie),ee=new Qg(C,Rt,tt,bt,ie,V),Z=new y0(C,Ie),se=new n0,oe=new l0(tt),ae=new ym(C,Rt,he,O,m,o),Y=new f0(C,O,bt),de=new b0(I,rt,bt,he),R=new Sm(I,tt,rt),W=new Fm(I,tt,rt),rt.programs=ee.programs,C.capabilities=bt,C.extensions=tt,C.properties=Ie,C.renderLists=se,C.shadowMap=Y,C.state=he,C.info=rt}if(v!==fn)y=new Hm(v,t.width,t.height,a,i,s);let ge=new pu(C,I);this.xr=ge,this.getContext=function(){return I},this.getContextAttributes=function(){return I.getContextAttributes()},this.forceContextLoss=function(){let x=tt.get("WEBGL_lose_context");if(x)x.loseContext()},this.forceContextRestore=function(){let x=tt.get("WEBGL_lose_context");if(x)x.restoreContext()},this.getPixelRatio=function(){return Ce},this.setPixelRatio=function(x){if(x===void 0||x===Ce)return;Ce=x,this.setSize(ye,Re,!1)},this.getSize=function(x){return x.set(ye,Re)},this.setSize=function(x,P,G=!0){if(ge.isPresenting){Le("WebGLRenderer: Can't change size while VR device is presenting.");return}if(ye=x,Re=P,t.width=Math.floor(x*Ce),t.height=Math.floor(P*Ce),G===!0)t.style.width=x+"px",t.style.height=P+"px";if(y!==null)y.setSize(t.width,t.height);this.setViewport(0,0,x,P)},this.getDrawingBufferSize=function(x){return x.set(ye*Ce,Re*Ce).floor()},this.setDrawingBufferSize=function(x,P,G){if(ye=x,Re=P,Ce=G,t.width=Math.floor(x*G),t.height=Math.floor(P*G),y!==null)y.setSize(t.width,t.height);this.setViewport(0,0,x,P)},this.setEffects=function(x){if(v===fn){Pe("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(x){for(let P=0;P<x.length;P++)if(x[P].isOutputPass===!0){Le("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}y.setEffects(x||[])},this.getCurrentViewport=function(x){return x.copy(j)},this.getViewport=function(x){return x.copy(We)},this.setViewport=function(x,P,G,B){if(x.isVector4)We.set(x.x,x.y,x.z,x.w);else We.set(x,P,G,B);he.viewport(j.copy(We).multiplyScalar(rn()).round())},this.getScissor=function(x){return x.copy(Oe)},this.setScissor=function(x,P,G,B){if(x.isVector4)Oe.set(x.x,x.y,x.z,x.w);else Oe.set(x,P,G,B);he.scissor(Se.copy(Oe).multiplyScalar(rn()).round())},this.getScissorTest=function(){return ot},this.setScissorTest=function(x){he.setScissorTest(ot=x)},this.setOpaqueSort=function(x){be=x},this.setTransparentSort=function(x){Qe=x},this.getClearColor=function(x){return x.copy(ae.getClearColor())},this.setClearColor=function(){ae.setClearColor(...arguments)},this.getClearAlpha=function(){return ae.getClearAlpha()},this.setClearAlpha=function(){ae.setClearAlpha(...arguments)},this.clear=function(x=!0,P=!0,G=!0){let B=0;if(x){let z=!1;if(k!==null){let le=k.texture.format;z=S.has(le)}if(z){let le=k.texture.type,xe=p.has(le),ce=ae.getClearColor(),me=ae.getClearAlpha(),{r:Te,g:De,b:Ye}=ce;if(xe)g[0]=Te,g[1]=De,g[2]=Ye,g[3]=me,I.clearBufferuiv(I.COLOR,0,g);else w[0]=Te,w[1]=De,w[2]=Ye,w[3]=me,I.clearBufferiv(I.COLOR,0,w)}else B|=I.COLOR_BUFFER_BIT}if(P)B|=I.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0);if(G)B|=I.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295);if(B!==0)I.clear(B)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(x){x.setRenderer(this),L=x},this.dispose=function(){if(t.removeEventListener("webglcontextlost",re,!1),t.removeEventListener("webglcontextrestored",Be,!1),t.removeEventListener("webglcontextcreationerror",we,!1),y!==null)y.dispose();ae.dispose(),se.dispose(),oe.dispose(),Ue.dispose(),Ie.dispose(),Rt.dispose(),O.dispose(),_.dispose(),ie.dispose(),de.dispose(),ee.dispose(),ge.dispose(),ge.removeEventListener("sessionstart",al),ge.removeEventListener("sessionend",ol),Yn.stop()};function re(x){x.preventDefault(),mo("WebGLRenderer: Context Lost."),F=!0}function Be(){mo("WebGLRenderer: Context Restored."),F=!1;let x=rt.autoReset,P=Y.enabled,G=Y.autoUpdate,B=Y.needsUpdate,z=Y.type;pe(),rt.autoReset=x,Y.enabled=P,Y.autoUpdate=G,Y.needsUpdate=B,Y.type=z}function we(x){Pe("WebGLRenderer: A WebGL context could not be created. Reason: ",x.statusMessage)}function fe(x){let P=x.target;P.removeEventListener("dispose",fe),He(P)}function He(x){mt(x),Ie.remove(x)}function mt(x){let P=Ie.get(x).programs;if(P!==void 0){if(P.forEach(function(G){ee.releaseProgram(G)}),x.isShaderMaterial||x.isNodeMaterial)ee.releaseShaderCache(x)}}this.renderBufferDirect=function(x,P,G,B,z,le){if(P===null)P=Wt;let xe=z.isMesh&&z.matrixWorld.determinantAffine()<0,ce=Lu(x,P,G,B,z);he.setMaterial(B,xe);let me=G.index,Te=1;if(B.wireframe===!0){if(me=_.getWireframeAttribute(G),me===void 0)return;Te=2}let De=G.drawRange,Ye=G.attributes.position,Me=De.start*Te,Xe=(De.start+De.count)*Te;if(le!==null)Me=Math.max(Me,le.start*Te),Xe=Math.min(Xe,(le.start+le.count)*Te);if(me!==null)Me=Math.max(Me,0),Xe=Math.min(Xe,me.count);else if(Ye!==void 0&&Ye!==null)Me=Math.max(Me,0),Xe=Math.min(Xe,Ye.count);let ht=Xe-Me;if(ht<0||ht===1/0)return;ie.setup(z,B,ce,G,me);let at,nt=R;if(me!==null)at=b.get(me),nt=W,nt.setIndex(at);if(z.isMesh)if(B.wireframe===!0)he.setLineWidth(B.wireframeLinewidth*rn()),nt.setMode(I.LINES);else nt.setMode(I.TRIANGLES);else if(z.isLine){let Ct=B.linewidth;if(Ct===void 0)Ct=1;if(he.setLineWidth(Ct*rn()),z.isLineSegments)nt.setMode(I.LINES);else if(z.isLineLoop)nt.setMode(I.LINE_LOOP);else nt.setMode(I.LINE_STRIP)}else if(z.isPoints)nt.setMode(I.POINTS);else if(z.isSprite)nt.setMode(I.TRIANGLES);if(z.isBatchedMesh)if(!tt.get("WEBGL_multi_draw")){let{_multiDrawStarts:Ct,_multiDrawCounts:ve,_multiDrawCount:Ot}=z,Ke=me?b.get(me).bytesPerElement:1,$n=Ie.get(B).currentProgram.getUniforms();for(let Pt=0;Pt<Ot;Pt++)$n.setValue(I,"_gl_DrawID",Pt),nt.render(Ct[Pt]/Ke,ve[Pt])}else nt.renderMultiDraw(z._multiDrawStarts,z._multiDrawCounts,z._multiDrawCount);else if(z.isInstancedMesh)nt.renderInstances(Me,ht,z.count);else if(G.isInstancedBufferGeometry){let Ct=G._maxInstanceCount!==void 0?G._maxInstanceCount:1/0,ve=Math.min(G.instanceCount,Ct);nt.renderInstances(Me,ht,ve)}else nt.render(Me,ht)};function Zt(x,P,G,B){if(L!==null&&x.isNodeMaterial)L.setObject(B,x);if(pt===!0)V.setState(x,G,!1);if(x.transparent===!0&&x.side===Bt&&x.forceSinglePass===!1)x.side=Dt,x.needsUpdate=!0,es(x,P,B),x.side=Gi,x.needsUpdate=!0,es(x,P,B),x.side=Bt;else es(x,P,B)}this.compile=function(x,P,G=null){if(G===null)G=x;if(L!==null)L.renderStart(x,P,G);if(T=oe.get(G),T.init(P),f.push(T),G.traverseVisible(function(z){if(z.isLight&&z.layers.test(P.layers)){if(T.pushLight(z),z.castShadow)T.pushShadow(z)}}),x!==G)x.traverseVisible(function(z){if(z.isLight&&z.layers.test(P.layers)){if(T.pushLight(z),z.castShadow)T.pushShadow(z)}});if(T.setupLights(),L!==null)L.updateLights(T.state.lightsArray);if(wt=this.localClippingEnabled,pt=V.init(this.clippingPlanes,wt),pt===!0)V.setGlobalState(this.clippingPlanes,P);if(L!==null)Y.render(T.state.shadowsArray,G,P);let B=new Set;if(x.traverse(function(z){if(!(z.isMesh||z.isPoints||z.isLine||z.isSprite))return;let le=z.material;if(le)if(Array.isArray(le))for(let xe=0;xe<le.length;xe++){let ce=le[xe];Zt(ce,G,P,z),B.add(ce)}else Zt(le,G,P,z),B.add(le)}),T=f.pop(),L!==null)L.renderEnd();return B},this.compileAsync=function(x,P,G=null){let B=this.compile(x,P,G);return new Promise((z)=>{function le(){if(B.forEach(function(xe){let me=Ie.get(xe).currentProgram;if(me===void 0||me.isReady())B.delete(xe)}),B.size===0){z(x);return}setTimeout(le,10)}if(tt.get("KHR_parallel_shader_compile")!==null)le();else setTimeout(le,10)})};let kr=null;function Cu(x){if(kr)kr(x)}function al(){Yn.stop()}function ol(){Yn.start()}let Yn=new Kh;if(Yn.setAnimationLoop(Cu),typeof self<"u")Yn.setContext(self);this.setAnimationLoop=function(x){kr=x,ge.setAnimationLoop(x),x===null?Yn.stop():Yn.start()},ge.addEventListener("sessionstart",al),ge.addEventListener("sessionend",ol),this.render=function(x,P){if(P!==void 0&&P.isCamera!==!0){Pe("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(F===!0)return;if(L!==null)L.renderStart(x,P);let G=ge.enabled===!0&&ge.isPresenting===!0,B=y!==null&&(k===null||G)&&y.begin(C,k);if(x.matrixWorldAutoUpdate===!0)x.updateMatrixWorld();if(P.parent===null&&P.matrixWorldAutoUpdate===!0)P.updateMatrixWorld();if(ge.enabled===!0&&ge.isPresenting===!0&&(y===null||y.isCompositing()===!1)){if(ge.cameraAutoUpdate===!0)ge.updateCamera(P);P=ge.getCamera()}if(x.isScene===!0)x.onBeforeRender(C,x,P,k);if(T=oe.get(x,f.length),T.init(P),T.state.textureUnits=Ue.getTextureUnits(),f.push(T),sn.multiplyMatrices(P.projectionMatrix,P.matrixWorldInverse),P.isArrayCamera)ut.setFromArrayCamera(P);else Je.setFromProjectionMatrix(sn,po,P.reversedDepth);if(wt=this.localClippingEnabled,pt=V.init(this.clippingPlanes,wt),M=se.get(x,E.length),M.init(),E.push(M),this.info.render.frame++,ge.enabled===!0&&ge.isPresenting===!0){let xe=C.xr.getDepthSensingMesh();if(xe!==null)zr(xe,P,-1/0,C.sortObjects)}if(zr(x,P,0,C.sortObjects),M.finish(),L!==null)L.updateLights(T.state.lightsArray);if(C.sortObjects===!0)M.sort(be,Qe);if(Ft=ge.enabled===!1||ge.isPresenting===!1||ge.hasDepthSensing()===!1,Ft)ae.addToRenderList(M,x);if(this.info.autoReset===!0)this.info.reset();if(pt===!0)V.beginShadows();let z=T.state.shadowsArray;if(Y.render(z,x,P),pt===!0)V.endShadows();if((B&&y.hasRenderPass())===!1){let xe=M.opaque,ce=M.transmissive;if(T.setupLights(),P.isArrayCamera){let me=P.cameras;if(ce.length>0)for(let Te=0,De=me.length;Te<De;Te++){let Ye=me[Te];cl(xe,ce,x,Ye)}if(Ft)ae.render(x);for(let Te=0,De=me.length;Te<De;Te++){let Ye=me[Te];ll(M,x,Ye,Ye.viewport)}}else{if(ce.length>0)cl(xe,ce,x,P);if(Ft)ae.render(x);ll(M,x,P)}}if(k!==null&&Q===0)Ue.updateMultisampleRenderTarget(k),Ue.updateRenderTargetMipmap(k);if(B)y.end(C);if(x.isScene===!0)x.onAfterRender(C,x,P);if(ie.resetDefaultState(),te=-1,X=null,f.pop(),f.length>0){if(T=f[f.length-1],Ue.setTextureUnits(T.state.textureUnits),pt===!0)V.setGlobalState(C.clippingPlanes,T.state.camera)}else T=null;if(E.pop(),E.length>0)M=E[E.length-1];else M=null;if(L!==null)L.renderEnd()};function zr(x,P,G,B){if(x.visible===!1)return;if(x.layers.test(P.layers)){if(x.isGroup)G=x.renderOrder;else if(x.isLOD){if(x.autoUpdate===!0)x.update(P)}else if(x.isLight){if(T.pushLight(x),x.castShadow)T.pushShadow(x)}else if(x.isSprite){let xe=P.isArrayCamera?ut:Je;if(!x.frustumCulled||x.intersectsFrustum(xe)){if(B)Et.setFromMatrixPosition(x.matrixWorld).applyMatrix4(sn);let ce=O.update(x),me=x.material;if(me.visible)M.push(x,ce,me,G,Et.z,null,P)}}else if(x.isMesh||x.isLine||x.isPoints){let xe=P.isArrayCamera?ut:Je;if(!x.frustumCulled||x.intersectsFrustum(xe)){let ce=O.update(x),me=x.material;if(B){if(x.boundingSphere!==void 0){if(x.boundingSphere===null)x.computeBoundingSphere();Et.copy(x.boundingSphere.center)}else{if(ce.boundingSphere===null)ce.computeBoundingSphere();Et.copy(ce.boundingSphere.center)}Et.applyMatrix4(x.matrixWorld).applyMatrix4(sn)}if(Array.isArray(me)){let Te=ce.groups;for(let De=0,Ye=Te.length;De<Ye;De++){let Me=Te[De],Xe=me[Me.materialIndex];if(Xe&&Xe.visible)M.push(x,ce,Xe,G,Et.z,Me,P)}}else if(me.visible)M.push(x,ce,me,G,Et.z,null,P)}}}let le=x.children;for(let xe=0,ce=le.length;xe<ce;xe++)zr(le[xe],P,G,B)}function ll(x,P,G,B){let{opaque:z,transmissive:le,transparent:xe}=x;if(T.setupLightsView(G),pt===!0)V.setGlobalState(C.clippingPlanes,G);if(B)he.viewport(j.copy(B));if(z.length>0)Rs(z,P,G);if(le.length>0)Rs(le,P,G);if(xe.length>0)Rs(xe,P,G);he.buffers.depth.setTest(!0),he.buffers.depth.setMask(!0),he.buffers.color.setMask(!0),he.setPolygonOffset(!1)}function cl(x,P,G,B){if((G.isScene===!0?G.overrideMaterial:null)!==null)return;if(T.state.transmissionRenderTarget[B.id]===void 0){let Me=tt.has("EXT_color_buffer_half_float")||tt.has("EXT_color_buffer_float");T.state.transmissionRenderTarget[B.id]=new tn(1,1,{generateMipmaps:!0,type:Me?en:fn,minFilter:Wi,samples:Math.max(4,bt.samples),stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:$e.workingColorSpace})}let le=T.state.transmissionRenderTarget[B.id],xe=B.viewport||j;le.setSize(xe.z*C.transmissionResolutionScale,xe.w*C.transmissionResolutionScale);let ce=C.getRenderTarget(),me=C.getActiveCubeFace(),Te=C.getActiveMipmapLevel();if(C.setRenderTarget(le),C.getClearColor(J),ne=C.getClearAlpha(),ne<1)C.setClearColor(16777215,0.5);if(C.clear(),Ft)ae.render(G);let De=C.toneMapping;C.toneMapping=yn;let Ye=B.viewport;if(B.viewport!==void 0)B.viewport=void 0;if(T.setupLightsView(B),pt===!0)V.setGlobalState(C.clippingPlanes,B);if(Rs(x,G,B),Ue.updateMultisampleRenderTarget(le),Ue.updateRenderTargetMipmap(le),tt.has("WEBGL_multisampled_render_to_texture")===!1){let Me=!1;for(let Xe=0,ht=P.length;Xe<ht;Xe++){let at=P[Xe],{object:nt,geometry:Ct,material:ve,group:Ot}=at;if(ve.side===Bt&&nt.layers.test(B.layers)){let Ke=ve.side;ve.side=Dt,ve.needsUpdate=!0,hl(nt,G,B,Ct,ve,Ot),ve.side=Ke,ve.needsUpdate=!0,Me=!0}}if(Me===!0)Ue.updateMultisampleRenderTarget(le),Ue.updateRenderTargetMipmap(le)}if(C.setRenderTarget(ce,me,Te),C.setClearColor(J,ne),Ye!==void 0)B.viewport=Ye;C.toneMapping=De}function Rs(x,P,G){let B=P.isScene===!0?P.overrideMaterial:null;for(let z=0,le=x.length;z<le;z++){let xe=x[z],{object:ce,geometry:me,group:Te}=xe,De=xe.material;if(De.allowOverride===!0&&B!==null)De=B;if(ce.layers.test(G.layers))hl(ce,P,G,me,De,Te)}}function hl(x,P,G,B,z,le){if(L!==null&&z.isNodeMaterial)L.setObject(x,z);if(x.onBeforeRender(C,P,G,B,z,le),x.modelViewMatrix.multiplyMatrices(G.matrixWorldInverse,x.matrixWorld),x.normalMatrix.getNormalMatrix(x.modelViewMatrix),z.onBeforeRender(C,P,G,B,x,le),z.transparent===!0&&z.side===Bt&&z.forceSinglePass===!1)z.side=Dt,z.needsUpdate=!0,C.renderBufferDirect(G,P,B,z,x,le),z.side=Gi,z.needsUpdate=!0,C.renderBufferDirect(G,P,B,z,x,le),z.side=Bt;else C.renderBufferDirect(G,P,B,z,x,le);x.onAfterRender(C,P,G,B,z,le)}function ul(x){let P=0;for(let G of x)if(G.texture!==null)P++;return P}function es(x,P,G){if(P.isScene!==!0)P=Wt;let B=Ie.get(x),z=T.state.lights,le=T.state.shadowsArray,xe=z.state.version,ce=ee.getParameters(x,z.state,le,P,G,T.state.lightProbeGridArray),me=ee.getProgramCacheKey(ce),Te=B.programs;B.environment=x.isMeshStandardMaterial||x.isMeshLambertMaterial||x.isMeshPhongMaterial?P.environment:null,B.fog=P.fog;let De=x.isMeshStandardMaterial||x.isMeshLambertMaterial&&!x.envMap||x.isMeshPhongMaterial&&!x.envMap;if(B.envMap=Rt.get(x.envMap||B.environment,De),B.envMapRotation=B.environment!==null&&x.envMap===null?P.environmentRotation:x.envMapRotation,Te===void 0)x.addEventListener("dispose",fe),Te=new Map,B.programs=Te,B.programVariants=new Map;let Ye=Te.get(me);if(Ye!==void 0){if(B.currentProgram===Ye&&B.lightsStateVersion===xe)return fl(x,ce),Ye}else{if(ce.uniforms=ee.getUniforms(x),L!==null&&x.isNodeMaterial)L.build(x,G,ce);x.onBeforeCompile(ce,C),Ye=ee.acquireProgram(ce,me),Te.set(me,Ye),B.uniforms=ce.uniforms}let Me=B.uniforms;if(!x.isShaderMaterial&&!x.isRawShaderMaterial||x.clipping===!0)Me.clippingPlanes=V.uniform;if(fl(x,ce),B.needsLights=Du(x),B.lightsStateVersion=xe,B.needsLights)Me.ambientLightColor.value=z.state.ambient,Me.sunLights.value=z.state.sun,Me.sunLightShadows.value=z.state.sunShadow,Me.directionalLights.value=z.state.directional,Me.directionalLightShadows.value=z.state.directionalShadow,Me.spotLights.value=z.state.spot,Me.spotLightShadows.value=z.state.spotShadow,Me.rectAreaLights.value=z.state.rectArea,Me.ltc_1.value=z.state.rectAreaLTC1,Me.ltc_2.value=z.state.rectAreaLTC2,Me.pointLights.value=z.state.point,Me.pointLightShadows.value=z.state.pointShadow,Me.hemisphereLights.value=z.state.hemi,Me.sunShadowMatrix.value=z.state.sunShadowMatrix,Me.sunShadowCascade.value=z.state.sunShadowCascade,Me.directionalShadowMatrix.value=z.state.directionalShadowMatrix,Me.spotLightMatrix.value=z.state.spotLightMatrix,Me.spotLightMap.value=z.state.spotLightMap,Me.pointShadowMatrix.value=z.state.pointShadowMatrix;return B.numLightProbeGrids=ul(T.state.lightProbeGridArray),B.currentProgram=Ye,B.uniformsList=null,Ye}function Pu(x,P,G,B,z){let le=Ie.get(x),xe=le.currentProgram.id+","+B+","+z,ce=le.programVariants.get(xe);if(ce===void 0)ce=es(x,P,G),le.programVariants.set(xe,ce);else le.currentProgram=ce,le.uniformsList=null,le.outputColorSpace=B,le.toneMapping=z;return ce}function dl(x){if(x.uniformsList===null){let P=x.currentProgram.getUniforms();x.uniformsList=Ms.seqWithValue(P.seq,x.uniforms)}return x.uniformsList}function fl(x,P){let G=Ie.get(x);G.outputColorSpace=P.outputColorSpace,G.batching=P.batching,G.batchingColor=P.batchingColor,G.instancing=P.instancing,G.instancingColor=P.instancingColor,G.instancingMorph=P.instancingMorph,G.skinning=P.skinning,G.morphTargets=P.morphTargets,G.morphNormals=P.morphNormals,G.morphColors=P.morphColors,G.morphTargetsCount=P.morphTargetsCount,G.numClippingPlanes=P.numClippingPlanes,G.numIntersection=P.numClipIntersection,G.vertexAlphas=P.vertexAlphas,G.vertexTangents=P.vertexTangents,G.toneMapping=P.toneMapping}function Lu(x,P,G,B,z){if(P.isScene!==!0)P=Wt;Ue.resetTextureUnits();let le=P.fog,xe=B.isMeshStandardMaterial||B.isMeshLambertMaterial||B.isMeshPhongMaterial?P.environment:null,ce=k===null?C.outputColorSpace:k.isXRRenderTarget===!0?k.texture.colorSpace:$e.workingColorSpace,me=B.isMeshStandardMaterial||B.isMeshLambertMaterial&&!B.envMap||B.isMeshPhongMaterial&&!B.envMap,Te=Rt.get(B.envMap||xe,me),De=B.vertexColors===!0&&!!G.attributes.color&&G.attributes.color.itemSize===4,Ye=!!G.attributes.tangent&&(!!B.normalMap||B.anisotropy>0),Me=!!G.morphAttributes.position,Xe=!!G.morphAttributes.normal,ht=!!G.morphAttributes.color,at=yn;if(B.toneMapped){if(k===null||k.isXRRenderTarget===!0)at=C.toneMapping}let nt=G.morphAttributes.position||G.morphAttributes.normal||G.morphAttributes.color,Ct=nt!==void 0?nt.length:0,ve=Ie.get(B),Ot=T.state.lights;if(pt===!0){if(wt===!0||x!==X){let lt=x===X&&B.id===te;V.setState(B,x,lt)}}let Ke=!1,$n=!1;if(B.version===ve.__version){if(ve.needsLights&&ve.lightsStateVersion!==Ot.state.version)Ke=!0;else if(z.isBatchedMesh&&ve.batching===!1)Ke=!0;else if(!z.isBatchedMesh&&ve.batching===!0)Ke=!0;else if(z.isBatchedMesh&&ve.batchingColor===!0&&z._colorsTexture===null)Ke=!0;else if(z.isBatchedMesh&&ve.batchingColor===!1&&z._colorsTexture!==null)Ke=!0;else if(z.isInstancedMesh&&ve.instancing===!1)Ke=!0;else if(!z.isInstancedMesh&&ve.instancing===!0)Ke=!0;else if(z.isSkinnedMesh&&ve.skinning===!1)Ke=!0;else if(!z.isSkinnedMesh&&ve.skinning===!0)Ke=!0;else if(z.isInstancedMesh&&ve.instancingColor===!0&&z.instanceColor===null)Ke=!0;else if(z.isInstancedMesh&&ve.instancingColor===!1&&z.instanceColor!==null)Ke=!0;else if(z.isInstancedMesh&&ve.instancingMorph===!0&&z.morphTexture===null)Ke=!0;else if(z.isInstancedMesh&&ve.instancingMorph===!1&&z.morphTexture!==null)Ke=!0;else if(ve.envMap!==Te)Ke=!0;else if(B.fog===!0&&ve.fog!==le)Ke=!0;else if(ve.numClippingPlanes!==void 0&&(ve.numClippingPlanes!==V.numPlanes||ve.numIntersection!==V.numIntersection))Ke=!0;else if(ve.vertexAlphas!==De)Ke=!0;else if(ve.vertexTangents!==Ye)Ke=!0;else if(ve.morphTargets!==Me)Ke=!0;else if(ve.morphNormals!==Xe)Ke=!0;else if(ve.morphColors!==ht)Ke=!0;else if(ve.morphTargetsCount!==Ct)Ke=!0;else if(ve.numLightProbeGrids!==ul(T.state.lightProbeGridArray))Ke=!0;else if(ve.outputColorSpace!==ce||ve.toneMapping!==at)$n=!0}else Ke=!0,ve.__version=B.version;let Pt=ve.currentProgram;if(Ke===!0||$n===!0){if(Pt=$n===!0?Pu(B,P,z,ce,at):es(B,P,z),L&&B.isNodeMaterial)L.onUpdateProgram(B,Pt,ve)}let Cs=!1,On=!1,Zn=!1,Ze=Pt.getUniforms(),St=ve.uniforms;if(he.useProgram(Pt.program))Cs=!0,On=!0,Zn=!0;if(B.id!==te)te=B.id,On=!0;if(Cs||X!==x){if(he.buffers.depth.getReversed()&&x.reversedDepth!==!0)x._reversedDepth=!0,x.updateProjectionMatrix();Ze.setValue(I,"projectionMatrix",x.projectionMatrix),Ze.setValue(I,"viewMatrix",x.matrixWorldInverse);let _t=Ze.map.cameraPosition;if(_t!==void 0)_t.setValue(I,dt.setFromMatrixPosition(x.matrixWorld));if(bt.logarithmicDepthBuffer)Ze.setValue(I,"logDepthBufFC",2/(Math.log(x.far+1)/Math.LN2));if(B.isMeshPhongMaterial||B.isMeshToonMaterial||B.isMeshLambertMaterial||B.isMeshBasicMaterial||B.isMeshStandardMaterial||B.isShaderMaterial)Ze.setValue(I,"isOrthographic",x.isOrthographicCamera===!0);if(X!==x)X=x,On=!0,Zn=!0}if(ve.needsLights){if(Ot.state.sunShadowMap.length>0)Ze.setValue(I,"sunShadowMap",Ot.state.sunShadowMap,Ue);if(Ot.state.directionalShadowMap.length>0)Ze.setValue(I,"directionalShadowMap",Ot.state.directionalShadowMap,Ue);if(Ot.state.spotShadowMap.length>0)Ze.setValue(I,"spotShadowMap",Ot.state.spotShadowMap,Ue);if(Ot.state.pointShadowMap.length>0)Ze.setValue(I,"pointShadowMap",Ot.state.pointShadowMap,Ue)}if(z.isSkinnedMesh){Ze.setOptional(I,z,"bindMatrix"),Ze.setOptional(I,z,"bindMatrixInverse");let lt=z.skeleton;if(lt){if(lt.boneTexture===null)lt.computeBoneTexture();Ze.setValue(I,"boneTexture",lt.boneTexture,Ue)}}if(z.isBatchedMesh){if(Ze.setOptional(I,z,"batchingTexture"),Ze.setValue(I,"batchingTexture",z._matricesTexture,Ue),Ze.setOptional(I,z,"batchingIdTexture"),Ze.setValue(I,"batchingIdTexture",z._indirectTexture,Ue),Ze.setOptional(I,z,"batchingColorTexture"),z._colorsTexture!==null)Ze.setValue(I,"batchingColorTexture",z._colorsTexture,Ue)}let on=G.morphAttributes;if(on.position!==void 0||on.normal!==void 0||on.color!==void 0)Ee.update(z,G,Pt);if(On||ve.receiveShadow!==z.receiveShadow)ve.receiveShadow=z.receiveShadow,Ze.setValue(I,"receiveShadow",z.receiveShadow);if((B.isMeshStandardMaterial||B.isMeshLambertMaterial||B.isMeshPhongMaterial)&&B.envMap===null&&P.environment!==null)St.envMapIntensity.value=P.environmentIntensity;if(St.dfgLUT!==void 0)St.dfgLUT.value=M0();if(On){if(Ze.setValue(I,"toneMappingExposure",C.toneMappingExposure),ve.needsLights)Iu(St,Zn);if(le&&B.fog===!0)Z.refreshFogUniforms(St,le);if(Z.refreshMaterialUniforms(St,B,Ce,Re,T.state.transmissionRenderTarget[x.id]),ve.needsLights&&ve.numLightProbeGrids>0){let lt=A,_t=0;for(let gn of T.state.lightProbeGridArray){if(gn.texture===null)continue;lt.textures[_t]=gn.texture,lt.min[_t]=gn.boundingBox.min,lt.max[_t]=gn.boundingBox.max,lt.resolution[_t]=gn.resolution,lt.intensity[_t]=gn.intensity,_t++}for(let gn in lt)lt[gn].length=_t;St.probesSH.value=lt.textures,St.probesMin.value=lt.min,St.probesMax.value=lt.max,St.probesResolution.value=lt.resolution,St.probesIntensity.value=lt.intensity}Ms.upload(I,dl(ve),St,Ue)}if(B.isShaderMaterial&&B.uniformsNeedUpdate===!0)Ms.upload(I,dl(ve),St,Ue),B.uniformsNeedUpdate=!1;if(B.isSpriteMaterial)Ze.setValue(I,"center",z.center);if(Ze.setValue(I,"modelViewMatrix",z.modelViewMatrix),Ze.setValue(I,"normalMatrix",z.normalMatrix),Ze.setValue(I,"modelMatrix",z.matrixWorld),B.uniformsGroups!==void 0){let lt=B.uniformsGroups;for(let _t=0,gn=lt.length;_t<gn;_t++){let ml=lt[_t];de.update(ml,Pt),de.bind(ml,Pt)}}return Pt}function Iu(x,P){x.ambientLightColor.needsUpdate=P,x.sunLights.needsUpdate=P,x.sunLightShadows.needsUpdate=P,x.directionalLights.needsUpdate=P,x.directionalLightShadows.needsUpdate=P,x.pointLights.needsUpdate=P,x.pointLightShadows.needsUpdate=P,x.spotLights.needsUpdate=P,x.spotLightShadows.needsUpdate=P,x.rectAreaLights.needsUpdate=P,x.hemisphereLights.needsUpdate=P}function Du(x){return x.isMeshLambertMaterial||x.isMeshToonMaterial||x.isMeshPhongMaterial||x.isMeshStandardMaterial||x.isShadowMaterial||x.isShaderMaterial&&x.lights===!0}this.getActiveCubeFace=function(){return q},this.getActiveMipmapLevel=function(){return Q},this.getRenderTarget=function(){return k},this.setRenderTargetTextures=function(x,P,G){let B=Ie.get(x);if(B.__autoAllocateDepthBuffer=x.resolveDepthBuffer===!1,B.__autoAllocateDepthBuffer===!1)B.__useRenderToTexture=!1;Ie.get(x.texture).__webglTexture=P,Ie.get(x.depthTexture).__webglTexture=B.__autoAllocateDepthBuffer?void 0:G,B.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(x,P){let G=Ie.get(x);G.__webglFramebuffer=P,G.__useDefaultFramebuffer=P===void 0},this.setRenderTarget=function(x,P=0,G=0){k=x,q=P,Q=G;let B=null,z=!1,le=!1;if(x){let ce=Ie.get(x);if(ce.__useDefaultFramebuffer!==void 0){he.bindFramebuffer(I.FRAMEBUFFER,ce.__webglFramebuffer),j.copy(x.viewport),Se.copy(x.scissor),_e=x.scissorTest,he.viewport(j),he.scissor(Se),he.setScissorTest(_e),te=-1;return}else if(ce.__webglFramebuffer===void 0)Ue.setupRenderTarget(x);else if(ce.__hasExternalTextures)Ue.rebindTextures(x,Ie.get(x.texture).__webglTexture,Ie.get(x.depthTexture).__webglTexture);else if(x.depthBuffer){let De=x.depthTexture;if(ce.__boundDepthTexture!==De){if(De!==null&&Ie.has(De)&&(x.width!==De.image.width||x.height!==De.image.height))throw Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Ue.setupDepthRenderbuffer(x)}}let me=x.texture;if(me.isData3DTexture||me.isDataArrayTexture||me.isCompressedArrayTexture)le=!0;let Te=Ie.get(x).__webglFramebuffer;if(x.isWebGLCubeRenderTarget){if(Array.isArray(Te[P]))B=Te[P][G];else B=Te[P];z=!0}else if(x.samples>0&&Ue.useMultisampledRTT(x)===!1)B=Ie.get(x).__webglMultisampledFramebuffer;else if(Array.isArray(Te))B=Te[G];else B=Te;j.copy(x.viewport),Se.copy(x.scissor),_e=x.scissorTest}else j.copy(We).multiplyScalar(Ce).round(),Se.copy(Oe).multiplyScalar(Ce).round(),_e=ot;if(G!==0)B=H;if(he.bindFramebuffer(I.FRAMEBUFFER,B))he.drawBuffers(x,B);if(he.viewport(j),he.scissor(Se),he.setScissorTest(_e),z){let ce=Ie.get(x.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_CUBE_MAP_POSITIVE_X+P,ce.__webglTexture,G)}else if(le){let ce=P;for(let me=0;me<x.textures.length;me++){let Te=Ie.get(x.textures[me]);I.framebufferTextureLayer(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0+me,Te.__webglTexture,G,ce)}}else if(x!==null&&G!==0){let ce=Ie.get(x.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,ce.__webglTexture,G)}te=-1};function pl(x){let P=Ie.get(x);if(P.__readFormat!==x.format||P.__readType!==x.type)P.__readFormat=x.format,P.__readType=x.type,P.__formatReadable=bt.textureFormatReadable(x.format),P.__typeReadable=bt.textureTypeReadable(x.type);return P}if(this.readRenderTargetPixels=function(x,P,G,B,z,le,xe,ce=0){if(!(x&&x.isWebGLRenderTarget)){Pe("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let me=Ie.get(x).__webglFramebuffer;if(x.isWebGLCubeRenderTarget&&xe!==void 0)me=me[xe];if(Array.isArray(me))me=me[0];if(me){let Te=he.getBoundFramebuffer(I.READ_FRAMEBUFFER);he.bindFramebuffer(I.READ_FRAMEBUFFER,me);try{let De=x.textures[ce],{format:Ye,type:Me}=De;if(x.textures.length>1)I.readBuffer(I.COLOR_ATTACHMENT0+ce);let Xe=pl(De);if(Xe.__formatReadable===!1){Pe("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(Xe.__typeReadable===!1){Pe("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}if(P>=0&&P<=x.width-B&&(G>=0&&G<=x.height-z))I.readPixels(P,G,B,z,K.convert(Ye),K.convert(Me),le)}finally{he.bindFramebuffer(I.READ_FRAMEBUFFER,Te)}}},this.readRenderTargetPixelsAsync=async function(x,P,G,B,z,le,xe,ce=0){if(!(x&&x.isWebGLRenderTarget))throw Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let me=Ie.get(x).__webglFramebuffer;if(x.isWebGLCubeRenderTarget&&xe!==void 0)me=me[xe];if(Array.isArray(me))me=me[0];if(me)if(P>=0&&P<=x.width-B&&(G>=0&&G<=x.height-z)){let Te=he.getBoundFramebuffer(I.READ_FRAMEBUFFER);he.bindFramebuffer(I.READ_FRAMEBUFFER,me);let De=x.textures[ce],{format:Ye,type:Me}=De;if(x.textures.length>1)I.readBuffer(I.COLOR_ATTACHMENT0+ce);let Xe=pl(De);if(Xe.__formatReadable===!1)throw Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(Xe.__typeReadable===!1)throw Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let ht=I.createBuffer();I.bindBuffer(I.PIXEL_PACK_BUFFER,ht),I.bufferData(I.PIXEL_PACK_BUFFER,le.byteLength,I.STREAM_READ),I.readPixels(P,G,B,z,K.convert(Ye),K.convert(Me),0),I.bindBuffer(I.PIXEL_PACK_BUFFER,null),he.bindFramebuffer(I.READ_FRAMEBUFFER,Te);let at=I.fenceSync(I.SYNC_GPU_COMMANDS_COMPLETE,0);return I.flush(),await yh(I,at,4),I.bindBuffer(I.PIXEL_PACK_BUFFER,ht),I.getBufferSubData(I.PIXEL_PACK_BUFFER,0,le),I.bindBuffer(I.PIXEL_PACK_BUFFER,null),I.deleteBuffer(ht),I.deleteSync(at),le}else throw Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(x,P=null,G=0){let B=Math.pow(2,-G),z=Math.floor(x.image.width*B),le=Math.floor(x.image.height*B),xe=P!==null?P.x:0,ce=P!==null?P.y:0;Ue.setTexture2D(x,0),he.activeTexture(I.TEXTURE0),I.copyTexSubImage2D(I.TEXTURE_2D,G,0,0,xe,ce,z,le),he.unbindTexture()},this.copyTextureToTexture=function(x,P,G=null,B=null,z=0,le=0){let xe,ce,me,Te,De,Ye,Me,Xe,ht,at=x.isCompressedTexture?x.mipmaps[le]:x.image;if(G!==null)xe=G.max.x-G.min.x,ce=G.max.y-G.min.y,me=G.isBox3?G.max.z-G.min.z:1,Te=G.min.x,De=G.min.y,Ye=G.isBox3?G.min.z:0;else{let Ze=Math.pow(2,-z);if(xe=Math.floor(x.width*Ze),ce=Math.floor(x.height*Ze),x.isDataArrayTexture)me=at.depth;else if(x.isData3DTexture)me=Math.floor(at.depth*Ze);else me=1;Te=0,De=0,Ye=0}if(B!==null)Me=B.x,Xe=B.y,ht=B.z;else Me=0,Xe=0,ht=0;let nt=K.convert(P.format),Ct=K.convert(P.type),ve;if(P.isData3DTexture)Ue.setTexture3D(P,0),ve=I.TEXTURE_3D;else if(P.isDataArrayTexture||P.isCompressedArrayTexture)Ue.setTexture2DArray(P,0),ve=I.TEXTURE_2D_ARRAY;else Ue.setTexture2D(P,0),ve=I.TEXTURE_2D;he.activeTexture(I.TEXTURE0),he.pixelStorei(I.UNPACK_FLIP_Y_WEBGL,P.flipY),he.pixelStorei(I.UNPACK_PREMULTIPLY_ALPHA_WEBGL,P.premultiplyAlpha),he.pixelStorei(I.UNPACK_ALIGNMENT,P.unpackAlignment);let Ot=he.getParameter(I.UNPACK_ROW_LENGTH),Ke=he.getParameter(I.UNPACK_IMAGE_HEIGHT),$n=he.getParameter(I.UNPACK_SKIP_PIXELS),Pt=he.getParameter(I.UNPACK_SKIP_ROWS),Cs=he.getParameter(I.UNPACK_SKIP_IMAGES);he.pixelStorei(I.UNPACK_ROW_LENGTH,at.width),he.pixelStorei(I.UNPACK_IMAGE_HEIGHT,at.height),he.pixelStorei(I.UNPACK_SKIP_PIXELS,Te),he.pixelStorei(I.UNPACK_SKIP_ROWS,De),he.pixelStorei(I.UNPACK_SKIP_IMAGES,Ye);let On=x.isDataArrayTexture||x.isData3DTexture,Zn=P.isDataArrayTexture||P.isData3DTexture;if(x.isDepthTexture){let Ze=Ie.get(x),St=Ie.get(P),on=Ie.get(Ze.__renderTarget),lt=Ie.get(St.__renderTarget);he.bindFramebuffer(I.READ_FRAMEBUFFER,on.__webglFramebuffer),he.bindFramebuffer(I.DRAW_FRAMEBUFFER,lt.__webglFramebuffer);for(let _t=0;_t<me;_t++){if(On)I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,Ie.get(x).__webglTexture,z,Ye+_t),I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,Ie.get(P).__webglTexture,le,ht+_t);I.blitFramebuffer(Te,De,Te+xe,De+ce,Me,Xe,Me+xe,Xe+ce,I.DEPTH_BUFFER_BIT,I.NEAREST)}he.bindFramebuffer(I.READ_FRAMEBUFFER,null),he.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else if(z!==0||x.isRenderTargetTexture||Ie.has(x)){let Ze=Ie.get(x),St=Ie.get(P);he.bindFramebuffer(I.READ_FRAMEBUFFER,N),he.bindFramebuffer(I.DRAW_FRAMEBUFFER,U);for(let on=0;on<me;on++){if(On)I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,Ze.__webglTexture,z,Ye+on);else I.framebufferTexture2D(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,Ze.__webglTexture,z);if(Zn)I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,St.__webglTexture,le,ht+on);else I.framebufferTexture2D(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,St.__webglTexture,le);if(z!==0)I.blitFramebuffer(Te,De,Te+xe,De+ce,Me,Xe,Me+xe,Xe+ce,I.COLOR_BUFFER_BIT,I.NEAREST);else if(Zn)I.copyTexSubImage3D(ve,le,Me,Xe,ht+on,Te,De,xe,ce);else I.copyTexSubImage2D(ve,le,Me,Xe,Te,De,xe,ce)}he.bindFramebuffer(I.READ_FRAMEBUFFER,null),he.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else if(Zn)if(x.isDataTexture||x.isData3DTexture)I.texSubImage3D(ve,le,Me,Xe,ht,xe,ce,me,nt,Ct,at.data);else if(P.isCompressedArrayTexture)I.compressedTexSubImage3D(ve,le,Me,Xe,ht,at.width,at.height,me,nt,at.data);else I.texSubImage3D(ve,le,Me,Xe,ht,xe,ce,me,nt,Ct,at);else if(x.isDataTexture)I.texSubImage2D(I.TEXTURE_2D,le,Me,Xe,xe,ce,nt,Ct,at.data);else if(x.isCompressedTexture)I.compressedTexSubImage2D(I.TEXTURE_2D,le,Me,Xe,at.width,at.height,nt,at.data);else I.texSubImage2D(I.TEXTURE_2D,le,Me,Xe,xe,ce,nt,Ct,at);if(he.pixelStorei(I.UNPACK_ROW_LENGTH,Ot),he.pixelStorei(I.UNPACK_IMAGE_HEIGHT,Ke),he.pixelStorei(I.UNPACK_SKIP_PIXELS,$n),he.pixelStorei(I.UNPACK_SKIP_ROWS,Pt),he.pixelStorei(I.UNPACK_SKIP_IMAGES,Cs),le===0&&P.generateMipmaps===!0&&P.mipmapsAutoUpdate===!0)I.generateMipmap(ve);he.unbindTexture()},this.initRenderTarget=function(x){if(Ie.get(x).__webglFramebuffer===void 0)Ue.setupRenderTarget(x)},this.initTexture=function(x){if(x.isCubeTexture)Ue.setTextureCube(x,0);else if(x.isData3DTexture)Ue.setTexture3D(x,0);else if(x.isDataArrayTexture||x.isCompressedArrayTexture)Ue.setTexture2DArray(x,0);else Ue.setTexture2D(x,0);he.unbindTexture()},this.resetState=function(){q=0,Q=0,k=null,he.reset(),ie.reset()},typeof __THREE_DEVTOOLS__<"u")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return po}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=$e._getDrawingBufferColorSpace(e),t.unpackColorSpace=$e._getUnpackColorSpace()}}function $o(e,t,n,i){let s=Math.min(t-1,Math.max(0,e)),r=Math.floor(s+0.001),a=s-r,o=Math.min(i-1.0001,Math.max(0,n*(i-1))),l=Math.floor(o),c=o-l,h=r*i+l;if(a<0.001)return{poses:[h,h+1],weights:[1-c,c]};return{poses:[h,h+1,h+i,h+i+1],weights:[(1-a)*(1-c),(1-a)*c,a*(1-c),a*c]}}var gu=27*Math.PI/180,yi=[0,Math.sin(gu),-Math.cos(gu)],w0=0.33,E0=-0.12,T0=0.03,ws=(e,t)=>e+(w0-e)*t,A0={dumbbells:!1,setting:(e)=>-0.09+0.03*(e-1),mix(e,t){let n=Math.min(14.9999,Math.max(0,(ws(e,t)-E0)/T0)),i=Math.floor(n);return{poses:[i,i+1],weights:[1-(n-i),n-i]}},move(e,t,n){let i=ws(t,n);for(let s of["sled","lever"])e[s].position.set(yi[0]*i,yi[1]*i,yi[2]*i);e.stack.position.y=Math.max(0,i-t)}},R0=15,C0=8,P0=new D(1,0,0),L0={dumbbells:!0,setting:(e)=>e,mix:(e,t)=>$o(e/R0,5,t,C0),move(e,t,n,i,s){let[,r,a]=s.points.piv,o=t*Math.PI/180,l=e.back;l.rotation.x=o,l.position.set(0,r-(r*Math.cos(o)-a*Math.sin(o)),a-(r*Math.sin(o)+a*Math.cos(o)));for(let c of["dbL","dbR"]){let[h,u,d,m,v,S]=i[c];e[c].position.set(h,u,d),e[c].quaternion.copy(new Ht().setFromUnitVectors(P0,new D(m,v,S).normalize()))}}};function Zo(e,t){let n=e.length-1;for(let i=0;i<n;i++){let[s,r]=[e[i],e[i+1]];if(t<=r||i===n-1)return i+Math.min(1,Math.max(0,(t-s)/(r-s)))}return 0}function I0(e,[t,n,i,s,r,a,o],[l,c,h]){e.quaternion.set(s,r,a,o).normalize();let u=new D(l,c,h);e.position.copy(u).add(new D(t,n,i)).sub(u.clone().applyQuaternion(e.quaternion))}function D0(e){let{settings:t,steps:n}=e;return{dumbbells:!1,setting:(i)=>i,mix(i,s){let r=$o(Zo(t,i),t.length,s,n);return e.still?{...$o(0,1,s,n),joints:r}:r},move(i,s,r,a){for(let o in i){let l=a[`group ${o}`];if(l)I0(i[o],l,e.pivots[o]??[0,0,0])}}}}function _u(e,t){if(t.grid)return D0(t.grid);return e==="leg-press"?A0:L0}function xu(e,t,n){let i=t[e];if(i)return i.slice(0,3);let s=n.points[e];if(!s)throw Error(`point ${e} is unknown`);let r=n.grid?.on[e],a=r&&t[`group ${r}`];return a?[s[0]+a[0],s[1]+a[1],s[2]+a[2]]:s}var Fr="#ff7a3d",Qi={good:"#34c17a",bad:"#ff7a70",plain:Fr},At=(e,t,n=1)=>[e[0]+t[0]*n,e[1]+t[1]*n,e[2]+t[2]*n],Es=(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]],vu=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],Or=(e)=>{let t=Math.hypot(...e);return[e[0]/t,e[1]/t,e[2]/t]};function N0(e,t,n){return Math.acos(Math.min(1,Math.max(-1,vu(Or(Es(e,t)),Or(Es(n,t))))))*180/Math.PI}class Jo{stage;exercise;meta;labels;svg;layer;names=new Map;shown=new Set;shapes="";width=1;height=1;bottom=1;top=0;path=null;constructor(e,t,n,i,s,r){this.stage=e;this.exercise=t;this.meta=n;this.labels=i;this.svg=s;this.layer=r}resize(e,t,n,i){this.width=e,this.height=t,this.bottom=i,this.top=n,this.svg.setAttribute("viewBox",`0 0 ${e} ${t}`)}draw(e){if(this.shown=new Set,this.shapes="",e.tab!=="muscles")if(this.meta.grid)this.marks(e);else if(this.exercise.id==="leg-press")this.legPress(e);else this.inclinePress(e);this.svg.innerHTML=this.shapes;for(let[t,n]of this.names)if(!this.shown.has(t))n.style.display="none"}joint(e){return this.stage.joints[e].slice(0,3)}point(e){return this.meta.points[e]}legPress({tab:e,setting:t,option:n,value:i,amount:s,phase:r}){let[a,o,l]=[this.joint("hipL"),this.joint("kneeL"),this.joint("ankL")],c=e==="settings";if(!c||t==="seat"){let h=c?this.exercise.verdict(n).tone:"plain",u=At(o,[0.075,0,0]),d=c?Ps[n-1]:Math.round(N0(a,o,l));this.arc(u,Es(a,o),Es(l,o),0.15,Qi[h],0.3),this.name("knee",u,`${d}°`,`big ${h}`,0,-34)}if(!c){if(r==="end"||r==="start")return;let h=At([0.4,0.3,-0.02],yi,ws(i,s)),u=At(h,yi,0.3);if(r==="go")this.arrow(h,u,Fr);else this.arrow(u,h,"#fff")}else if(t==="seat")this.pointer("lever",At(At(this.point("lever"),[0,0.03,0.16]),yi,ws(i,s)),this.labels.seatLever,-50,62);else if(t==="load")this.pointer("pin",this.point("pin"),this.labels.pin,0,-58);else if(t==="feet"){this.pointer("heel",At(l,[0,-0.075,0.06]),this.labels.heelDown,-46,62);for(let h of["L","R"])this.line(At(this.joint(`knee${h}`),[0,0.03,0.02]),At(this.joint(`ank${h}`),[0,0.15,0]),"#fff",2.5,"1 7")}}inclinePress({tab:e,setting:t,option:n,value:i,amount:s,phase:r}){if(e==="move"){if(this.dumbbellPath(n),r==="end"||s>=0.55)return;let[a,o]=[this.joint("elL"),this.joint("wrL")];if(this.line(a,o,"#fff",3),s<0.12)this.name("forearm",At(a,Es(o,a),0.5),this.labels.forearm,"",40,84)}else if(t==="angle"){let a=this.exercise.verdict(n).tone,[,o,l]=this.point("piv"),c=[0.17,o+0.035,l],h=i*Math.PI/180,u=(d)=>[0,Math.sin(d),-Math.cos(d)];if(i>1)this.arc(c,u(0),u(h),0.62,Qi[a],0.22);else this.line(c,At(c,u(0),0.7),Qi[a],3);this.name("angle",At(c,u(h/2),0.74),`${Math.round(i)}°`,`big ${a}`,0,i<8?26:0)}else if(t==="pin")this.pointer("pin",this.point("pin"),this.labels.pin,0,62);else if(t==="feet")this.pointer("foot",At(this.joint("ankL"),[0,-0.06,0.1]),this.labels.footFlat,-30,-70)}marks({tab:e,setting:t,option:n,value:i,amount:s,phase:r}){let a=this.meta.grid;if(e==="move"){if(this.exercise.path){this.drawPath(this.exercise.path,n,Math.round(Zo(a.settings,i))*a.steps,a.steps);let c=this.path.points;if(r==="go")this.head(c.at(-2),c.at(-1),Fr);else if(r==="back")this.head(c[1],c[0],"#fff")}if(s<0.12&&r!=="end")for(let c of this.exercise.cues??[])this.mark(c,"#fff",i);return}let o=this.exercise.settings.find(({kind:c})=>c===t),l=o?.text?"#fff":Qi[this.exercise.verdict(n).tone];for(let c of o?.marks??[])this.mark(c,l,i)}mark(e,t,n){if(e.draw==="pointer")this.pointer(e.text,this.spot(e.at),e.text,e.dx,e.dy);else if(e.draw==="line")this.line(this.spot(e.from),this.spot(e.to),t,e.dashed?2.5:4,e.dashed?"1 7":"");else if(e.draw==="dot"){let[i,s]=this.project(this.spot(e.at));this.shapes+=`<circle cx="${i.toFixed(1)}" cy="${s.toFixed(1)}" r="6" fill="${t}" stroke="#fff" stroke-width="2"/>`}else{let i=this.spot(e.at),s=(90-n)*Math.PI/180,r=(o)=>[0,Math.sin(o),-Math.cos(o)];this.arc(i,r(0),r(s),0.5,t,0.22);let a=Object.keys(Qi).find((o)=>Qi[o]===t);this.name("lean",At(i,r(s/2),0.62),`${Math.round(90-n)}°`,`big ${a}`,0,0)}}spot(e){if(Array.isArray(e))return e;let{at:t,by:n}=typeof e==="string"?{at:e,by:[0,0,0]}:e,i=t.startsWith("-"),[s,r,a]=At(this.stage.pointAt(i?t.slice(1):t),n);return[i?-s:s,r,a]}dumbbellPath(e){this.drawPath("dbL",e,e/15*8,8)}drawPath(e,t,n,i){if(this.path?.option!==t)this.path={option:t,points:this.meta.joints.slice(n,n+i).map((r)=>r[e].slice(0,3))};let s=this.path.points.map((r)=>this.pair(r)).join(" ");this.shapes+=`<polyline points="${s}" fill="none" stroke="${Fr}" stroke-opacity=".75" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9"/>`}project(e){return this.stage.project(e,this.width,this.height)}pair(e){let[t,n]=this.project(e);return`${t.toFixed(1)},${n.toFixed(1)}`}arc(e,t,n,i,s,r){let[a,o]=[Or(t),Or(n)],l=Math.acos(Math.min(1,Math.max(-1,vu(a,o)))),c=Array.from({length:25},(u,d)=>{let m=d/24,v=At([0,0,0],a,Math.sin((1-m)*l)/Math.sin(l));return this.pair(At(e,At(v,o,Math.sin(m*l)/Math.sin(l)),i))}),h=this.pair(e);this.shapes+=`<polygon points="${h} ${c.join(" ")}" fill="${s}" fill-opacity="${r}"/><polygon points="${h} ${c.join(" ")}" fill="none" stroke="${s}" stroke-width="2.75" stroke-linejoin="round"/>`}line(e,t,n,i,s=""){this.shapes+=`<polyline points="${this.pair(e)} ${this.pair(t)}" stroke="${n}" stroke-width="${i}" stroke-linecap="round"${s?` stroke-dasharray="${s}"`:""}/>`}arrow(e,t,n){let[i,s]=this.project(e),[r,a]=this.project(t),o=Math.atan2(a-s,r-i),l=(c)=>`${(r-13*Math.cos(o+c)).toFixed(1)},${(a-13*Math.sin(o+c)).toFixed(1)}`;this.shapes+=`<g fill="none" stroke="${n}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="${i},${s} ${r},${a}"/><polyline points="${l(0.55)} ${r},${a} ${l(-0.55)}"/></g>`}head(e,t,n){let[i,s]=this.project(e),[r,a]=this.project(t),o=Math.atan2(a-s,r-i),l=(c)=>`${(r-14*Math.cos(o+c)).toFixed(1)},${(a-14*Math.sin(o+c)).toFixed(1)}`;this.shapes+=`<polyline points="${l(0.6)} ${r.toFixed(1)},${a.toFixed(1)} ${l(-0.6)}" fill="none" stroke="${n}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`}pointer(e,t,n,i,s){let[r,a]=this.project(t),[o,l]=this.name(e,t,n,"",i,s);this.shapes+=`<line x1="${r}" y1="${a}" x2="${o}" y2="${l}" stroke="#fff" stroke-width="2"/><circle cx="${r}" cy="${a}" r="5" fill="#ff6a2b" stroke="#fff" stroke-width="2"/>`}name(e,t,n,i,s,r){let a=this.names.get(e);if(!a)a=document.createElement("div"),this.layer.append(a),this.names.set(e,a);if(this.shown.add(e),a.textContent!==n)a.textContent=n;a.className=`name ${i}`,a.style.display="";let[o,l]=this.project(t),c=a.offsetWidth,h=Math.min(this.width-c-8,Math.max(8,o+s-c/2)),u=Math.max(this.top,Math.min(this.bottom-40,l+r-16));return a.style.transform=`translate(${h.toFixed(1)}px, ${u.toFixed(1)}px)`,[h+c/2,u+16]}}var yu=["move","settings","muscles"],U0=["","#a8412a","#e2521f","#ff6a2b"],F0=[0,0.3,0.62,1],O0='<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>',B0='<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>',qe=(e)=>document.getElementById(e),Ts=(e)=>e.target.closest("button");class Ko{stage;exercise;labels;tempo;overlay;tab="move";view="move";settingIndex=0;option;value;clock=0;playing=!matchMedia("(prefers-reduced-motion: reduce)").matches;goal=null;still=0;last=0;constructor(e,t,n,i){this.stage=e;this.exercise=t;this.labels=i;this.tempo=new Gr(t.downFirst),this.option=t.initial,this.value=this.settingOf(this.option),this.overlay=new Jo(e,t,n,i,document.querySelector("#over"),qe("names")),this.build(),this.stage.onTouch=()=>{this.view=null,this.drawViews()},addEventListener("resize",()=>this.layout()),this.show("move",0),this.layout()}frame(e){let t=Si((e-this.last)/1000,0,0.05);this.last=e,this.advance(t);let n=this.tab==="settings";this.still+=(Number(n)-this.still)*Math.min(1,t*7);let i=this.settingOf(this.option);if(this.value+=(i-this.value)*Math.min(1,t*6),Math.abs(i-this.value)<Math.abs(i)*0.001+0.0001)this.value=i;let{amount:s,phase:r}=this.tempo.at(this.clock),a=s*(1-this.still);this.stage.pose(this.value,a<0.001?0:a);let o=this.tempo.strength(r);if(this.stage.effort=this.exercise.muscles.map((l)=>F0[l.level(this.option)]*o),this.stage.render(e),this.overlay.draw({tab:this.tab,setting:this.exercise.settings[this.settingIndex].kind,option:this.option,value:this.value,amount:a,phase:r}),this.tab==="move")this.drawTimeline()}settingOf(e){return this.exercise.options.find(({value:t})=>t===e)?.at??this.stage.rig.setting(e)}advance(e){if(this.goal!==null){let t=this.goal-this.clock;if(this.clock+=Si(t,-e*5,e*5),Math.abs(this.goal-this.clock)<0.01)this.goal=null}else if(this.playing&&this.tab!=="settings")this.clock=(this.clock+e)%jn}build(){let{exercise:e,labels:t}=this;qe("stage").setAttribute("aria-label",t.stage),qe("tabs").innerHTML=yu.map((n)=>`<button role="tab" data-tab="${n}">${t[n]}</button>`).join(""),qe("steps").innerHTML=e.steps.map(([n],i)=>`<button data-step="${i}">${n}</button>`).join(""),qe("avoid").innerHTML=`<li><strong>${t.avoid}</strong></li>${e.avoid.map((n)=>`<li>${n}</li>`).join("")}`,qe("choices").innerHTML=e.settings.map((n,i)=>`<button data-setting="${i}">${n.name}</button>`).join(""),qe("bar").setAttribute("aria-label",t.progress),qe("bar").innerHTML=this.tempo.phases.map(({from:n,to:i})=>`<i style="left:${n/jn*100}%;width:calc(${(i-n)/jn*100}% - 3px)"><b></b></i>`).join("")+'<div id="knob"></div>',this.setPlaying(this.playing),this.drawSetting(),this.drawMuscles(),qe("tabs").onclick=(n)=>{let i=Ts(n)?.dataset.tab;if(i)this.show(i)},qe("views").onclick=(n)=>{let i=Ts(n)?.dataset.view;if(i)this.look(i,800)},qe("play").onclick=()=>this.setPlaying(!this.playing),qe("steps").onclick=(n)=>{let i=Ts(n)?.dataset.step;if(!i)return;this.setPlaying(!1),this.goal=this.tempo.stepTimes[Number(i)]},qe("choices").onclick=(n)=>{let i=Ts(n)?.dataset.setting;if(!i)return;this.settingIndex=Number(i),this.drawSetting(),this.look(e.settings[this.settingIndex].kind,1000)},qe("setting").onclick=(n)=>{let i=Ts(n)?.dataset.option;if(i===void 0)return;this.option=Number(i),this.drawSetting(),this.drawMuscles(),qe("setting").querySelector(`[data-option="${i}"]`)?.focus({preventScroll:!0})},this.listenToBar()}listenToBar(){let e=qe("bar"),t=!1,n=(i)=>{let{left:s,width:r}=e.getBoundingClientRect();this.clock=Si((i.clientX-s)/r,0,0.9999)*jn};e.onpointerdown=(i)=>{t=!0,e.setPointerCapture(i.pointerId),this.goal=null,this.setPlaying(!1),n(i)},e.onpointermove=(i)=>{if(t)n(i)},e.onpointerup=e.onpointercancel=()=>{t=!1},e.onkeydown=(i)=>{let s={ArrowRight:0.15,ArrowLeft:-0.15}[i.key];if(!s)return;this.setPlaying(!1),this.clock=Si(this.clock+s,0,jn-0.01),i.preventDefault()}}show(e,t=900){this.tab=e;for(let n of qe("tabs").children)n.setAttribute("aria-selected",String(n.dataset.tab===e));for(let n of yu)qe(n).hidden=n!==e;this.stage.showMuscles(e==="muscles"),this.stage.showControls(e==="settings"),this.look(e==="settings"?this.exercise.settings[this.settingIndex].kind:e,t)}setPlaying(e){if(this.playing=e,e)this.goal=null;qe("play").innerHTML=e?B0:O0,qe("play").setAttribute("aria-label",e?this.labels.pause:this.labels.play)}look(e,t){this.view=e;let n=(innerHeight-qe("sheet").offsetHeight-76)/innerHeight;this.stage.look(this.exercise.views[e],n,t),this.drawViews()}layout(){if(this.stage.resize(innerWidth,innerHeight,qe("sheet").offsetHeight-60),this.overlay.resize(innerWidth,innerHeight,qe("views").offsetTop+46,innerHeight-qe("sheet").offsetHeight),this.view)this.look(this.view,0)}drawViews(){let e=[["side",this.labels.side],["move","3/4"],["other",this.exercise.otherView]];qe("views").innerHTML=e.map(([t,n])=>`<button data-view="${t}" aria-pressed="${this.view===t}">${n}</button>`).join("")}drawSetting(){[...qe("choices").children].forEach((r,a)=>r.setAttribute("aria-pressed",String(a===this.settingIndex)));let e=this.exercise.settings[this.settingIndex];if(e.text){qe("setting").innerHTML=`<p class="verdict">${e.title}</p><p>${e.text}</p>`;return}let{tone:t,title:n,text:i}=this.exercise.verdict(this.option),s=this.exercise.options.map(({value:r,label:a,good:o})=>`<button data-option="${r}" class="${o?"good":""}" aria-pressed="${r===this.option}">${a}</button>`).join("");qe("setting").innerHTML=`<div class="options" role="group" aria-label="${this.exercise.optionsLabel}">${s}</div><div aria-live="polite"><p class="verdict ${t}">${n}</p><p>${i}</p></div>`}drawMuscles(){qe("effort").innerHTML=this.exercise.muscles.map(({name:e,level:t})=>{let n=t(this.option),i=[1,2,3].map((s)=>`<u class="${s<=n?"on":""}"></u>`).join("");return`<div>${e}<span role="img" aria-label="${this.labels.levels[n]}" style="--heat:${U0[n]}">${i}</span></div>`}).join(""),qe("note").textContent=this.exercise.muscleNote(this.option)}drawTimeline(){let e=this.tempo.stepAt(this.clock),[t,n]=this.exercise.steps[e];if(qe("step-title").textContent!==t)qe("step-title").textContent=t,qe("step-text").textContent=n,[...qe("steps").children].forEach((s,r)=>s.setAttribute("aria-current",String(r===e)));let i=this.clock/jn*100;qe("knob").style.left=`${i}%`,qe("bar").setAttribute("aria-valuenow",String(Math.round(i))),qe("bar").querySelectorAll("b").forEach((s,r)=>{let{from:a,to:o}=this.tempo.phases[r];s.style.transform=`scaleX(${Si((this.clock-a)/(o-a),0,1)})`})}}var bu={type:"change"},Qo={type:"start"},Mu={type:"end"},Br=new gs,Su=new jt,k0=Math.cos(70*xo.DEG2RAD),yt=new D,Vt=2*Math.PI,je={NONE:-1,ROTATE:0,DOLLY:1,PAN:2,TOUCH_ROTATE:3,TOUCH_PAN:4,TOUCH_DOLLY_PAN:5,TOUCH_DOLLY_ROTATE:6},jo=0.000001;class el extends Cr{constructor(e,t=null){super(e,t);if(this.state=je.NONE,this.target=new D,this.cursor=new D,this.minDistance=0,this.maxDistance=1/0,this.minZoom=0,this.maxZoom=1/0,this.minTargetRadius=0,this.maxTargetRadius=1/0,this.minPolarAngle=0,this.maxPolarAngle=Math.PI,this.minAzimuthAngle=-1/0,this.maxAzimuthAngle=1/0,this.enableDamping=!1,this.dampingFactor=0.05,this.enableZoom=!0,this.zoomSpeed=1,this.enableRotate=!0,this.rotateSpeed=1,this.keyRotateSpeed=1,this.enablePan=!0,this.panSpeed=1,this.screenSpacePanning=!0,this.keyPanSpeed=7,this.zoomToCursor=!1,this.autoRotate=!1,this.autoRotateSpeed=2,this.keys={LEFT:"ArrowLeft",UP:"ArrowUp",RIGHT:"ArrowRight",BOTTOM:"ArrowDown"},this.mouseButtons={LEFT:Gn.ROTATE,MIDDLE:Gn.DOLLY,RIGHT:Gn.PAN},this.touches={ONE:Vn.ROTATE,TWO:Vn.DOLLY_PAN},this.target0=this.target.clone(),this.position0=this.object.position.clone(),this.zoom0=this.object.zoom,this._cursorStyle="",this._domElementKeyEvents=null,this._lastPosition=new D,this._lastQuaternion=new Ht,this._lastTargetPosition=new D,this._quat=new Ht().setFromUnitVectors(e.up,new D(0,1,0)),this._quatInverse=this._quat.clone().invert(),this._spherical=new Fn,this._sphericalDelta=new Fn,this._scale=1,this._panOffset=new D,this._rotateStart=new Ae,this._rotateEnd=new Ae,this._rotateDelta=new Ae,this._panStart=new Ae,this._panEnd=new Ae,this._panDelta=new Ae,this._dollyStart=new Ae,this._dollyEnd=new Ae,this._dollyDelta=new Ae,this._dollyDirection=new D,this._mouse=new Ae,this._performCursorZoom=!1,this._pointers=[],this._pointerPositions={},this._controlActive=!1,this._onPointerMove=H0.bind(this),this._onPointerDown=z0.bind(this),this._onPointerUp=G0.bind(this),this._onContextMenu=Z0.bind(this),this._onMouseWheel=X0.bind(this),this._onKeyDown=q0.bind(this),this._onTouchStart=Y0.bind(this),this._onTouchMove=$0.bind(this),this._onMouseDown=V0.bind(this),this._onMouseMove=W0.bind(this),this._interceptControlDown=J0.bind(this),this._interceptControlUp=K0.bind(this),this.domElement!==null)this.connect(this.domElement);this.update()}set cursorStyle(e){if(this._cursorStyle=e,e==="grab")this.domElement.style.cursor="grab";else this.domElement.style.cursor=""}get cursorStyle(){return this._cursorStyle}connect(e){super.connect(e),this.domElement.addEventListener("pointerdown",this._onPointerDown),this.domElement.addEventListener("pointercancel",this._onPointerUp),this.domElement.addEventListener("contextmenu",this._onContextMenu),this.domElement.addEventListener("wheel",this._onMouseWheel,{passive:!1}),this.domElement.ownerDocument.addEventListener("keydown",this._interceptControlDown,{passive:!0,capture:!0}),this.domElement.style.touchAction="none"}disconnect(){if(this.state=je.NONE,this.domElement.removeEventListener("pointerdown",this._onPointerDown),this.domElement.ownerDocument.removeEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.removeEventListener("pointerup",this._onPointerUp),this.domElement.removeEventListener("pointercancel",this._onPointerUp),this.domElement.removeEventListener("wheel",this._onMouseWheel),this.domElement.removeEventListener("contextmenu",this._onContextMenu),this.stopListenToKeyEvents(),this.domElement.ownerDocument.removeEventListener("keydown",this._interceptControlDown,{capture:!0}),this.domElement.ownerDocument.removeEventListener("keyup",this._interceptControlUp,{capture:!0}),this._controlActive=!1,this._pointers.length=0,this._pointerPositions={},this.domElement.style.touchAction="",this._cursorStyle==="grab")this.domElement.style.cursor=""}dispose(){this.disconnect()}getPolarAngle(){return this._spherical.phi}getAzimuthalAngle(){return this._spherical.theta}getDistance(){return this.object.position.distanceTo(this.target)}listenToKeyEvents(e){e.addEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=e}stopListenToKeyEvents(){if(this._domElementKeyEvents!==null)this._domElementKeyEvents.removeEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=null}saveState(){this.target0.copy(this.target),this.position0.copy(this.object.position),this.zoom0=this.object.zoom}reset(){this.target.copy(this.target0),this.object.position.copy(this.position0),this.object.zoom=this.zoom0,this._sphericalDelta.set(0,0,0),this._panOffset.set(0,0,0),this.object.updateProjectionMatrix(),this.dispatchEvent(bu),this.update(),this.state=je.NONE}pan(e,t){this._pan(e,t),this.update()}dollyIn(e){this._dollyIn(e),this.update()}dollyOut(e){this._dollyOut(e),this.update()}rotateLeft(e){this._rotateLeft(e),this.update()}rotateUp(e){this._rotateUp(e),this.update()}update(e=null){let t=this.object.position;if(yt.copy(t).sub(this.target),yt.applyQuaternion(this._quat),this._spherical.setFromVector3(yt),this.autoRotate&&this.state===je.NONE)this._rotateLeft(this._getAutoRotationAngle(e));if(this.enableDamping)this._spherical.theta+=this._sphericalDelta.theta*this.dampingFactor,this._spherical.phi+=this._sphericalDelta.phi*this.dampingFactor;else this._spherical.theta+=this._sphericalDelta.theta,this._spherical.phi+=this._sphericalDelta.phi;let n=this.minAzimuthAngle,i=this.maxAzimuthAngle;if(isFinite(n)&&isFinite(i)){if(n<-Math.PI)n+=Vt;else if(n>Math.PI)n-=Vt;if(i<-Math.PI)i+=Vt;else if(i>Math.PI)i-=Vt;if(n<=i)this._spherical.theta=Math.max(n,Math.min(i,this._spherical.theta));else this._spherical.theta=this._spherical.theta>(n+i)/2?Math.max(n,this._spherical.theta):Math.min(i,this._spherical.theta)}if(this._spherical.phi=Math.max(this.minPolarAngle,Math.min(this.maxPolarAngle,this._spherical.phi)),this._spherical.makeSafe(),this.enableDamping===!0)this.target.addScaledVector(this._panOffset,this.dampingFactor);else this.target.add(this._panOffset);this.target.sub(this.cursor),this.target.clampLength(this.minTargetRadius,this.maxTargetRadius),this.target.add(this.cursor);let s=!1;if(this.zoomToCursor&&this._performCursorZoom||this.object.isOrthographicCamera)this._spherical.radius=this._clampDistance(this._spherical.radius);else{let r=this._spherical.radius;this._spherical.radius=this._clampDistance(this._spherical.radius*this._scale),s=r!=this._spherical.radius}if(yt.setFromSpherical(this._spherical),yt.applyQuaternion(this._quatInverse),t.copy(this.target).add(yt),this.object.lookAt(this.target),this.enableDamping===!0)this._sphericalDelta.theta*=1-this.dampingFactor,this._sphericalDelta.phi*=1-this.dampingFactor,this._panOffset.multiplyScalar(1-this.dampingFactor);else this._sphericalDelta.set(0,0,0),this._panOffset.set(0,0,0);if(this.zoomToCursor&&this._performCursorZoom){let r=null;if(this.object.isPerspectiveCamera){let a=yt.length();r=this._clampDistance(a*this._scale);let o=a-r;this.object.position.addScaledVector(this._dollyDirection,o),this.object.updateMatrixWorld(),s=!!o}else if(this.object.isOrthographicCamera){let a=new D(this._mouse.x,this._mouse.y,0);a.unproject(this.object);let o=this.object.zoom;this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),this.object.updateProjectionMatrix(),s=o!==this.object.zoom;let l=new D(this._mouse.x,this._mouse.y,0);l.unproject(this.object),this.object.position.sub(l).add(a),this.object.updateMatrixWorld(),r=yt.length()}else console.warn("WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled."),this.zoomToCursor=!1;if(r!==null)if(this.screenSpacePanning)this.target.set(0,0,-1).transformDirection(this.object.matrix).multiplyScalar(r).add(this.object.position);else if(Br.origin.copy(this.object.position),Br.direction.set(0,0,-1).transformDirection(this.object.matrix),Math.abs(this.object.up.dot(Br.direction))<k0)this.object.lookAt(this.target);else Su.setFromNormalAndCoplanarPoint(this.object.up,this.target),Br.intersectPlane(Su,this.target)}else if(this.object.isOrthographicCamera){let r=this.object.zoom;if(this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),r!==this.object.zoom)this.object.updateProjectionMatrix(),s=!0}if(this._scale=1,this._performCursorZoom=!1,s||this._lastPosition.distanceToSquared(this.object.position)>jo||8*(1-this._lastQuaternion.dot(this.object.quaternion))>jo||this._lastTargetPosition.distanceToSquared(this.target)>jo)return this.dispatchEvent(bu),this._lastPosition.copy(this.object.position),this._lastQuaternion.copy(this.object.quaternion),this._lastTargetPosition.copy(this.target),!0;return!1}_getAutoRotationAngle(e){if(e!==null)return Vt/60*this.autoRotateSpeed*e;else return Vt/60/60*this.autoRotateSpeed}_getZoomScale(e){let t=Math.abs(e*0.01);return Math.pow(0.95,this.zoomSpeed*t)}_rotateLeft(e){this._sphericalDelta.theta-=e}_rotateUp(e){this._sphericalDelta.phi-=e}_panLeft(e,t){yt.setFromMatrixColumn(t,0),yt.multiplyScalar(-e),this._panOffset.add(yt)}_panUp(e,t){if(this.screenSpacePanning===!0)yt.setFromMatrixColumn(t,1);else yt.setFromMatrixColumn(t,0),yt.crossVectors(this.object.up,yt);yt.multiplyScalar(e),this._panOffset.add(yt)}_pan(e,t){let n=this.domElement;if(this.object.isPerspectiveCamera){let i=this.object.position;yt.copy(i).sub(this.target);let s=yt.length();s*=Math.tan(this.object.fov/2*Math.PI/180),this._panLeft(2*e*s/n.clientHeight,this.object.matrix),this._panUp(2*t*s/n.clientHeight,this.object.matrix)}else if(this.object.isOrthographicCamera)this._panLeft(e*(this.object.right-this.object.left)/this.object.zoom/n.clientWidth,this.object.matrix),this._panUp(t*(this.object.top-this.object.bottom)/this.object.zoom/n.clientHeight,this.object.matrix);else console.warn("WARNING: OrbitControls.js encountered an unknown camera type - pan disabled."),this.enablePan=!1}_dollyOut(e){if(this.object.isPerspectiveCamera||this.object.isOrthographicCamera)this._scale/=e;else console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1}_dollyIn(e){if(this.object.isPerspectiveCamera||this.object.isOrthographicCamera)this._scale*=e;else console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1}_updateZoomParameters(e,t){if(!this.zoomToCursor)return;this._performCursorZoom=!0;let n=this.domElement.getBoundingClientRect(),i=e-n.left,s=t-n.top,{width:r,height:a}=n;this._mouse.x=i/r*2-1,this._mouse.y=-(s/a)*2+1,this._dollyDirection.set(this._mouse.x,this._mouse.y,1).unproject(this.object).sub(this.object.position).normalize()}_clampDistance(e){return Math.max(this.minDistance,Math.min(this.maxDistance,e))}_handleMouseDownRotate(e){this._rotateStart.set(e.clientX,e.clientY)}_handleMouseDownDolly(e){this._updateZoomParameters(e.clientX,e.clientY),this._dollyStart.set(e.clientX,e.clientY)}_handleMouseDownPan(e){this._panStart.set(e.clientX,e.clientY)}_handleMouseMoveRotate(e){this._rotateEnd.set(e.clientX,e.clientY),this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);let t=this.domElement;this._rotateLeft(Vt*this._rotateDelta.x/t.clientHeight),this._rotateUp(Vt*this._rotateDelta.y/t.clientHeight),this._rotateStart.copy(this._rotateEnd),this.update()}_handleMouseMoveDolly(e){if(this._dollyEnd.set(e.clientX,e.clientY),this._dollyDelta.subVectors(this._dollyEnd,this._dollyStart),this._dollyDelta.y>0)this._dollyOut(this._getZoomScale(this._dollyDelta.y));else if(this._dollyDelta.y<0)this._dollyIn(this._getZoomScale(this._dollyDelta.y));if(this._dollyStart.copy(this._dollyEnd),this.zoomToCursor)this._performCursorZoom=!0,this._dollyDirection.set(this._mouse.x,this._mouse.y,1).unproject(this.object).sub(this.object.position).normalize();this.update()}_handleMouseMovePan(e){this._panEnd.set(e.clientX,e.clientY),this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd),this.update()}_handleMouseWheel(e){if(this._updateZoomParameters(e.clientX,e.clientY),e.deltaY<0)this._dollyIn(this._getZoomScale(e.deltaY));else if(e.deltaY>0)this._dollyOut(this._getZoomScale(e.deltaY));this.update()}_handleKeyDown(e){let t=!1;switch(e.code){case this.keys.UP:if(e.ctrlKey||e.metaKey||e.shiftKey){if(this.enableRotate)this._rotateUp(Vt*this.keyRotateSpeed/this.domElement.clientHeight)}else if(this.enablePan)this._pan(0,this.keyPanSpeed);t=!0;break;case this.keys.BOTTOM:if(e.ctrlKey||e.metaKey||e.shiftKey){if(this.enableRotate)this._rotateUp(-Vt*this.keyRotateSpeed/this.domElement.clientHeight)}else if(this.enablePan)this._pan(0,-this.keyPanSpeed);t=!0;break;case this.keys.LEFT:if(e.ctrlKey||e.metaKey||e.shiftKey){if(this.enableRotate)this._rotateLeft(Vt*this.keyRotateSpeed/this.domElement.clientHeight)}else if(this.enablePan)this._pan(this.keyPanSpeed,0);t=!0;break;case this.keys.RIGHT:if(e.ctrlKey||e.metaKey||e.shiftKey){if(this.enableRotate)this._rotateLeft(-Vt*this.keyRotateSpeed/this.domElement.clientHeight)}else if(this.enablePan)this._pan(-this.keyPanSpeed,0);t=!0;break}if(t)e.preventDefault(),this.update()}_handleTouchStartRotate(e){if(this._pointers.length===1)this._rotateStart.set(e.pageX,e.pageY);else{let t=this._getSecondPointerPosition(e),n=0.5*(e.pageX+t.x),i=0.5*(e.pageY+t.y);this._rotateStart.set(n,i)}}_handleTouchStartPan(e){if(this._pointers.length===1)this._panStart.set(e.pageX,e.pageY);else{let t=this._getSecondPointerPosition(e),n=0.5*(e.pageX+t.x),i=0.5*(e.pageY+t.y);this._panStart.set(n,i)}}_handleTouchStartDolly(e){let t=this._getSecondPointerPosition(e),n=e.pageX-t.x,i=e.pageY-t.y,s=Math.sqrt(n*n+i*i);this._dollyStart.set(0,s)}_handleTouchStartDollyPan(e){if(this.enableZoom)this._handleTouchStartDolly(e);if(this.enablePan)this._handleTouchStartPan(e)}_handleTouchStartDollyRotate(e){if(this.enableZoom)this._handleTouchStartDolly(e);if(this.enableRotate)this._handleTouchStartRotate(e)}_handleTouchMoveRotate(e){if(this._pointers.length==1)this._rotateEnd.set(e.pageX,e.pageY);else{let n=this._getSecondPointerPosition(e),i=0.5*(e.pageX+n.x),s=0.5*(e.pageY+n.y);this._rotateEnd.set(i,s)}this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);let t=this.domElement;this._rotateLeft(Vt*this._rotateDelta.x/t.clientHeight),this._rotateUp(Vt*this._rotateDelta.y/t.clientHeight),this._rotateStart.copy(this._rotateEnd)}_handleTouchMovePan(e){if(this._pointers.length===1)this._panEnd.set(e.pageX,e.pageY);else{let t=this._getSecondPointerPosition(e),n=0.5*(e.pageX+t.x),i=0.5*(e.pageY+t.y);this._panEnd.set(n,i)}this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd)}_handleTouchMoveDolly(e){let t=this._getSecondPointerPosition(e),n=e.pageX-t.x,i=e.pageY-t.y,s=Math.sqrt(n*n+i*i);this._dollyEnd.set(0,s),this._dollyDelta.set(0,Math.pow(this._dollyEnd.y/this._dollyStart.y,this.zoomSpeed)),this._dollyOut(this._dollyDelta.y),this._dollyStart.copy(this._dollyEnd);let r=(e.pageX+t.x)*0.5,a=(e.pageY+t.y)*0.5;this._updateZoomParameters(r,a)}_handleTouchMoveDollyPan(e){if(this.enableZoom)this._handleTouchMoveDolly(e);if(this.enablePan)this._handleTouchMovePan(e)}_handleTouchMoveDollyRotate(e){if(this.enableZoom)this._handleTouchMoveDolly(e);if(this.enableRotate)this._handleTouchMoveRotate(e)}_addPointer(e){this._pointers.push(e.pointerId)}_removePointer(e){delete this._pointerPositions[e.pointerId];for(let t=0;t<this._pointers.length;t++)if(this._pointers[t]==e.pointerId){this._pointers.splice(t,1);return}}_isTrackingPointer(e){for(let t=0;t<this._pointers.length;t++)if(this._pointers[t]==e.pointerId)return!0;return!1}_trackPointer(e){let t=this._pointerPositions[e.pointerId];if(t===void 0)t=new Ae,this._pointerPositions[e.pointerId]=t;t.set(e.pageX,e.pageY)}_getSecondPointerPosition(e){let t=e.pointerId===this._pointers[0]?this._pointers[1]:this._pointers[0];return this._pointerPositions[t]}_customWheelEvent(e){let t=e.deltaMode,n={clientX:e.clientX,clientY:e.clientY,deltaY:e.deltaY};switch(t){case 1:n.deltaY*=16;break;case 2:n.deltaY*=100;break}if(e.ctrlKey&&!this._controlActive)n.deltaY*=10;return n}}function z0(e){if(this.enabled===!1)return;if(this._pointers.length===0)this.domElement.setPointerCapture(e.pointerId),this.domElement.ownerDocument.addEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.addEventListener("pointerup",this._onPointerUp);if(this._isTrackingPointer(e))return;if(this._addPointer(e),e.pointerType==="touch")this._onTouchStart(e);else this._onMouseDown(e);if(this._cursorStyle==="grab")this.domElement.style.cursor="grabbing"}function H0(e){if(this.enabled===!1)return;if(e.pointerType==="touch")this._onTouchMove(e);else this._onMouseMove(e)}function G0(e){switch(this._removePointer(e),this._pointers.length){case 0:if(this.domElement.releasePointerCapture(e.pointerId),this.domElement.ownerDocument.removeEventListener("pointermove",this._onPointerMove),this.domElement.ownerDocument.removeEventListener("pointerup",this._onPointerUp),this.dispatchEvent(Mu),this.state=je.NONE,this._cursorStyle==="grab")this.domElement.style.cursor="grab";break;case 1:let t=this._pointers[0],n=this._pointerPositions[t];this._onTouchStart({pointerId:t,pageX:n.x,pageY:n.y});break}}function V0(e){let t;switch(e.button){case 0:t=this.mouseButtons.LEFT;break;case 1:t=this.mouseButtons.MIDDLE;break;case 2:t=this.mouseButtons.RIGHT;break;default:t=-1}switch(t){case Gn.DOLLY:if(this.enableZoom===!1)return;this._handleMouseDownDolly(e),this.state=je.DOLLY;break;case Gn.ROTATE:if(e.ctrlKey||e.metaKey||e.shiftKey){if(this.enablePan===!1)return;this._handleMouseDownPan(e),this.state=je.PAN}else{if(this.enableRotate===!1)return;this._handleMouseDownRotate(e),this.state=je.ROTATE}break;case Gn.PAN:if(e.ctrlKey||e.metaKey||e.shiftKey){if(this.enableRotate===!1)return;this._handleMouseDownRotate(e),this.state=je.ROTATE}else{if(this.enablePan===!1)return;this._handleMouseDownPan(e),this.state=je.PAN}break;default:this.state=je.NONE}if(this.state!==je.NONE)this.dispatchEvent(Qo)}function W0(e){switch(this.state){case je.ROTATE:if(this.enableRotate===!1)return;this._handleMouseMoveRotate(e);break;case je.DOLLY:if(this.enableZoom===!1)return;this._handleMouseMoveDolly(e);break;case je.PAN:if(this.enablePan===!1)return;this._handleMouseMovePan(e);break}}function X0(e){if(this.enabled===!1||this.enableZoom===!1||this.state!==je.NONE)return;e.preventDefault(),this.dispatchEvent(Qo),this._handleMouseWheel(this._customWheelEvent(e)),this.dispatchEvent(Mu)}function q0(e){if(this.enabled===!1)return;this._handleKeyDown(e)}function Y0(e){switch(this._trackPointer(e),this._pointers.length){case 1:switch(this.touches.ONE){case Vn.ROTATE:if(this.enableRotate===!1){this.state=je.NONE;break}this._handleTouchStartRotate(e),this.state=je.TOUCH_ROTATE;break;case Vn.PAN:if(this.enablePan===!1){this.state=je.NONE;break}this._handleTouchStartPan(e),this.state=je.TOUCH_PAN;break;default:this.state=je.NONE}break;case 2:switch(this.touches.TWO){case Vn.DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchStartDollyPan(e),this.state=je.TOUCH_DOLLY_PAN;break;case Vn.DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchStartDollyRotate(e),this.state=je.TOUCH_DOLLY_ROTATE;break;default:this.state=je.NONE}break;default:this.state=je.NONE}if(this.state!==je.NONE)this.dispatchEvent(Qo)}function $0(e){switch(this._trackPointer(e),this.state){case je.TOUCH_ROTATE:if(this.enableRotate===!1)return;this._handleTouchMoveRotate(e),this.update();break;case je.TOUCH_PAN:if(this.enablePan===!1)return;this._handleTouchMovePan(e),this.update();break;case je.TOUCH_DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchMoveDollyPan(e),this.update();break;case je.TOUCH_DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchMoveDollyRotate(e),this.update();break;default:this.state=je.NONE}}function Z0(e){if(this.enabled===!1)return;e.preventDefault()}function J0(e){if(e.key==="Control")this._controlActive=!0,this.domElement.ownerDocument.addEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0})}function K0(e){if(e.key==="Control")this._controlActive=!1,this.domElement.ownerDocument.removeEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0})}var bi={muscles:{value:0},effort:{value:new it},glow:{value:0}};function tl(e,t,n){let i=document.createElement("canvas");i.width=i.height=e,n(i.getContext("2d"),e);let s=new br(i);return s.wrapS=s.wrapT=sr,s.repeat.set(t,t),s.anisotropy=8,s}var nl=(e,t,n,i,s)=>tl(256,s,(r,a)=>{let o=Math.floor((t+n)/2);r.fillStyle=`rgb(${o},${o},${o})`,r.fillRect(0,0,a,a);let l=7,c=()=>(l=l*16807%2147483647)/2147483647;for(let h=0;h<e;h++){let u=Math.floor(t+c()*(n-t)),d=i*(0.5+c()),m=c()*a,v=c()*a;r.fillStyle=`rgba(${u},${u},${u},.55)`;for(let S of[-a,0,a])for(let p of[-a,0,a])r.beginPath(),r.arc(m+S,v+p,d,0,7),r.fill()}}),wu=()=>nl(5000,90,160,1.5,26),j0=(e,t)=>{e.fillStyle="#555",e.fillRect(0,0,t,t),e.fillStyle="#ccc";for(let n=0;n<4;n++)for(let i=0;i<4;i++)e.beginPath(),e.arc(i*32+16,n*32+16,9,0,7),e.fill()},Q0=(e,t)=>{e.fillStyle="#888",e.fillRect(0,0,t,t),e.strokeStyle="#222",e.lineWidth=3;for(let n=-t;n<t*2;n+=8)e.beginPath(),e.moveTo(n,0),e.lineTo(n+t,t),e.moveTo(n+t,0),e.lineTo(n,t),e.stroke()};function As(e,t){let n=t==="skin";return e.onBeforeCompile=(i)=>{Object.assign(i.uniforms,{uMuscles:bi.muscles,uEffort:bi.effort}),i.vertexShader=i.vertexShader.replace("#include <common>",`#include <common>
attribute float aShade; attribute vec4 aMask; attribute float aFibre; attribute float aHeight;
varying float vShade; varying vec4 vMask; varying float vFibre; varying float vHeight;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vShade = aShade; vMask = aMask; vFibre = aFibre; vHeight = aHeight;`),i.fragmentShader=i.fragmentShader.replace("#include <common>",`#include <common>
varying float vShade; varying vec4 vMask; varying float vFibre; varying float vHeight;
uniform float uMuscles; uniform vec4 uEffort;
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float noise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash1(i), hash1(i + 1.), f); }`).replace("#include <color_fragment>",`#include <color_fragment>
float light = dot(diffuseColor.rgb, vec3(.3, .6, .1));
vec4 mask = smoothstep(vec4(.36), vec4(.56), vMask);
float fibre = .50 + .55 * noise1(vFibre * 5.) + .30 * (noise1(vFibre * 17.) - .5);
vec4 lit = mask * uEffort;
float effort = max(max(lit.x, lit.y), max(lit.z, lit.w));
float muscle = max(max(mask.x, mask.y), max(mask.z, mask.w));
vec3 calm = ${n?"vec3(.27, .262, .26) * (.55 + .75 * light)":"vec3(.035, .036, .042)"};
vec3 flesh = mix(mix(vec3(.23, .085, .065), vec3(.50, .075, .03), smoothstep(.15, .58, effort)), vec3(.95, .115, .008), smoothstep(.55, 1., effort));
vec3 shown = mix(calm, flesh * fibre, muscle * ${n?"1.":".75"} * step(.001, effort));
diffuseColor.rgb = mix(diffuseColor.rgb, shown, uMuscles);
${n?`float shorts = smoothstep(.030, .034, vHeight) * (1. - smoothstep(.218, .222, vHeight));
vec3 dark = vec3(.022, .023, .027) + flesh * fibre * muscle * .42 * smoothstep(.1, .5, effort);
diffuseColor.rgb = mix(diffuseColor.rgb, dark, shorts * step(.001, uMuscles));`:""}`).replace("#include <aomap_fragment>",`vec3 shade = pow(vec3(vShade), ${n?"mix(vec3(.86, 1.12, 1.22), vec3(1.1), uMuscles)":"vec3(1.15)"});
reflectedLight.indirectDiffuse *= shade;
reflectedLight.indirectSpecular *= vShade * vShade;
reflectedLight.directDiffuse *= mix(vec3(1.), shade, .55);
reflectedLight.directSpecular *= mix(1., vShade, .7);
totalEmissiveRadiance += vec3(1., .16, .02) * effort * effort * muscle * uMuscles * .22 * fibre;`)},e.customProgramCacheKey=()=>`person-${t}`,e}class il{paint=nl(2600,105,150,2.2,1);leather=nl(2200,70,175,4.2,3);studs=tl(128,2,j0);knurling=tl(64,6,Q0);looks={frame:{color:5592923,metalness:0.55,roughness:0.42,bumpMap:this.paint,bumpScale:0.25},shell:{color:3421498,metalness:0.1,roughness:0.5,bumpMap:this.paint,bumpScale:0.5},dark:{color:1842464,metalness:0.1,roughness:0.38},vinyl:{color:2500138,metalness:0,roughness:0.5,bumpMap:this.leather,bumpScale:0.7,clearcoat:0.18,clearcoatRoughness:0.45},rubber:{color:1776414,metalness:0,roughness:0.85},grip:{color:2237223,metalness:0,roughness:0.78,bumpMap:this.studs,bumpScale:2.2},chrome:{color:15132906,metalness:1,roughness:0.09},steel:{color:11843515,metalness:1,roughness:0.28},silver:{color:10725034,metalness:0.85,roughness:0.34},plate:{color:4408650,metalness:0.75,roughness:0.36},hole:{color:263172,metalness:0,roughness:0.9},urethane:{color:1973793,metalness:0,roughness:0.46,clearcoat:0.25,clearcoatRoughness:0.4},knurl:{color:12567238,metalness:1,roughness:0.36,bumpMap:this.knurling,bumpScale:1.4},accent:{color:16734743,metalness:0,roughness:0.36,clearcoat:0.5,clearcoatRoughness:0.25}};make(e,t){let n=this.looks[e];if(!n)throw Error(`material ${e} is unknown`);let i=new Mn(n);return i.onBeforeCompile=(s)=>{s.uniforms.tShade={value:t},s.uniforms.uGlow=e==="accent"?bi.glow:{value:0},s.vertexShader=s.vertexShader.replace("#include <common>",`#include <common>
attribute vec2 aShadeUv; varying vec2 vShadeUv;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vShadeUv = aShadeUv;`),s.fragmentShader=s.fragmentShader.replace("#include <common>",`#include <common>
uniform sampler2D tShade; uniform float uGlow; varying vec2 vShadeUv;`).replace("vec3 outgoingLight =",`float shade = texture2D(tShade, vShadeUv).r;
reflectedLight.indirectDiffuse *= shade;
reflectedLight.indirectSpecular *= mix(shade, 1., metalness * .35);
reflectedLight.directDiffuse *= mix(1., shade, .4);
totalEmissiveRadiance += vec3(1., .27, .04) * uGlow;
vec3 outgoingLight =`)},i.customProgramCacheKey=()=>`machine-${e}`,i}}function Eu(e){let t=new mn({transparent:!0,depthWrite:!1,lights:!0,uniforms:wr.merge([ue.lights,{tShade:{value:null}}]),vertexShader:`varying vec3 vWorld;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  vec4 worldPosition = modelMatrix * vec4(position, 1.);
  vWorld = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  #include <shadowmap_vertex>
}`,fragmentShader:`varying vec3 vWorld;
uniform sampler2D tShade;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
float hash2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main() {
  vec2 p = vWorld.xz;
  float r = length(p);
  vec2 u = p / 4.4 + .5;
  float shade = 1.;
  if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) shade = texture2D(tShade, u).r;
  shade = mix(shade, 1., smoothstep(1.8, 2.2, max(abs(p.x), abs(p.y))));
  float sun = getShadowMask();
  float speck = step(.965, hash2(floor(p * 260.))) * (1. - smoothstep(1., 3.6, distance(cameraPosition, vWorld) / 1.6));
  vec2 tile = abs(fract(p + .5) - .5);
  float seam = 1. - smoothstep(.001, .006, min(tile.x, tile.y));
  vec3 rubber = vec3(.082, .083, .090) + vec3(.10, .10, .11) * speck * .6 + .012 * hash2(floor(p * 700.));
  rubber *= 1. - .5 * seam;
  vec3 light = vec3(1.05) * shade + vec3(1.25, 1.18, 1.08) * sun * mix(.4, 1., shade) * .75;
  gl_FragColor = vec4(rubber * light * (.80 - .35 * smoothstep(.0, 3.4, r)), 1. - smoothstep(1.5, 4.6, r));
  #include <colorspace_fragment>
}`});return t.uniforms.tShade.value=e,t}var e_=0.0001,t_=0.00392156862745098;class sl{pack;group=new dn;layers=[];body;skin;dressedIndex;bareIndex;points;shades;poses;poseShades;poseSize;shadeSize;bareNow=!1;constructor(e,t,n){this.pack=t;this.skin=As(new Mn({map:n("skin",!0),color:15789032,roughness:0.56,bumpMap:wu(),bumpScale:0.35,sheen:0.12,sheenRoughness:0.6,sheenColor:new Fe(0.5,0.28,0.22),specularIntensity:0.7}),"skin");let i=this.materials(n);for(let[r,a,o]of e.meta.layers)this.layers.push(this.layer(e,r,a,o,i[r]));this.body=this.layers.find((r)=>r.name==="body"),this.bareIndex=new ft(e.array("body.i"),1),this.dressedIndex=new ft(e.array("body.tee"),1),this.body.mesh.geometry.setIndex(this.dressedIndex),this.group.add(...this.layers.map((r)=>r.mesh));let s=e.meta.layers.reduce((r,a)=>r+a[2],0);this.points=new Float32Array(s*3),this.shades=new Float32Array(s),this.poses=n_(t),this.poseSize=s*3,this.poseShades=i_(t),this.shadeSize=this.poseShades.length/(this.poses.length/this.poseSize)}get bare(){return this.bareNow}set bare(e){this.bareNow=e;for(let t of this.layers)if(t.name==="tee"||t.name==="shorts")t.mesh.visible=!e;this.body.mesh.geometry.setIndex(e?this.bareIndex:this.dressedIndex)}set sheen(e){this.skin.sheen=0.001+0.12*e}pose(e){this.blend(e.poses,e.weights);for(let r of this.layers)if(r.mesh.visible)this.draw(r);let t=this.pack.meta.joints,{poses:n,weights:i}=e.joints??e,s={};for(let r in t[0])s[r]=t[0][r].map((a,o)=>n.reduce((l,c,h)=>l+t[c][r][o]*i[h],0));return s}blend(e,t){let{points:n,shades:i,poseSize:s,shadeSize:r}=this;n.fill(0),i.fill(0);let a=r-i.length;e.forEach((o,l)=>{let c=t[l]*e_,h=o*s;for(let m=0;m<s;m++)n[m]+=this.poses[h+m]*c;let u=t[l]*t_,d=o*r;for(let m=0;m<i.length;m++)i[m]+=this.poseShades[d+(this.bareNow&&m<a?i.length+m:m)]*u})}draw(e){let{points:t,shades:n}=this,{triangles:i,sums:s,source:r}=e,a=e.first*3;s.fill(0);for(let h=0;h<i.length;h+=3){let u=i[h]*3,d=i[h+1]*3,m=i[h+2]*3,v=t[a+u],S=t[a+u+1],p=t[a+u+2],g=t[a+d]-v,w=t[a+d+1]-S,A=t[a+d+2]-p,M=t[a+m]-v,T=t[a+m+1]-S,E=t[a+m+2]-p,f=w*E-A*T,y=A*M-g*E,C=g*T-w*M;s[u]+=f,s[u+1]+=y,s[u+2]+=C,s[d]+=f,s[d+1]+=y,s[d+2]+=C,s[m]+=f,s[m+1]+=y,s[m+2]+=C}let o=e.position.array,l=e.normal.array,c=e.shade.array;for(let h=0;h<r.length;h++){let u=r[h]*3,d=h*3,m=1/(Math.hypot(s[u],s[u+1],s[u+2])||1);for(let v=0;v<3;v++)o[d+v]=t[a+u+v],l[d+v]=s[u+v]*m;c[h]=n[e.first+r[h]]}e.position.needsUpdate=e.normal.needsUpdate=e.shade.needsUpdate=!0}materials(e){let t=e("cloth_n",!1),n=new Mn({color:12170927,roughness:0.92,normalMap:t,normalScale:new Ae(1.15,1.15),map:e("cloth_ao",!0),sheen:0.4,sheenRoughness:0.8,sheenColor:new Fe(0.3,0.3,0.3),side:Bt}),i=new Mn({color:3092790,roughness:0.8,normalMap:t,normalScale:new Ae(1.3,1.3),sheen:0.5,sheenRoughness:0.6,sheenColor:new Fe(0.12,0.12,0.14),side:Bt});return{body:this.skin,tee:As(n,"cloth"),shorts:As(i,"cloth"),shoes:As(new Mn({map:e("shoe",!0),roughness:0.72}),"skin"),hair:new gi({map:e("hair",!0),color:9404276,roughness:0.5,alphaTest:0.32,side:Bt,alphaToCoverage:!0}),eyes:new Mn({map:e("eye",!0),roughness:0.12,transparent:!0,clearcoat:1,clearcoatRoughness:0.04,color:14606046}),brow:new gi({map:e("brow",!0),roughness:0.8,transparent:!0,depthWrite:!1,color:7829367}),lash:new gi({map:e("lash",!0),roughness:0.8,transparent:!0,depthWrite:!1,side:Bt,color:2236962,opacity:0.55})}}layer(e,t,n,i,s){let r=e.array(`${t}.g`),a=e.array(`${t}.i`),o=new Gt,l=(w,A,M,T=!1)=>{let E=new ft(A,M,T);return o.setAttribute(w,E),E},c=(w,A)=>l(w,new Float32Array(r.length*A),A).setUsage(uo),h=c("position",3),u=c("normal",3),d=c("aShade",1);l("uv",e.array(`${t}.uv`),2),o.setIndex(new ft(a,1));let m=new Uint8Array(r.length*4),v=new Float32Array(r.length),S=new Float32Array(r.length).fill(9);if(t==="body"||t==="tee"||t==="shorts"){let w=this.pack.array(`${t}.mask`),A=this.pack.array(`${t}.fibre`);r.forEach((M,T)=>{for(let E=0;E<4;E++)m[T*4+E]=w[M*4+E];v[T]=A[M]})}if(t==="body"){let w=e.array("body.y");r.forEach((A,M)=>S[M]=w[A])}l("aMask",m,4,!0),l("aFibre",v,1),l("aHeight",S,1);let p=new Nt(o,s);p.frustumCulled=!1;let g=t==="brow"||t==="lash";return p.castShadow=p.receiveShadow=!g&&t!=="eyes",p.renderOrder=g?2:t==="eyes"?1:0,{name:t,first:n,mesh:p,source:r,triangles:Uint16Array.from(a,(w)=>r[w]),sums:new Float32Array(i*3),position:h,normal:u,shade:d}}}function n_(e){let t=e.array("poses.low"),n=e.array("poses.high"),[i,s,r]=e.shape("poses.low"),a=r*s,o=new Int16Array(i*a);for(let l=0;l<i;l++)for(let c=0;c<s;c++)for(let h=0;h<r;h++){let u=(l*s+c)*r+h,d=l*a+h*s+c,m=t[u]|n[u]<<8;o[d]=l?o[d-a]+m:m}return o}function i_(e){let t=e.array("shades"),n=e.shape("shades")[1],i=new Uint8Array(t.length);for(let s=0;s<t.length;s++)i[s]=s>=n?i[s-n]+t[s]:t[s];return i}var Tu=30,Au=0.5;class rl{bodyPack;pack;onTouch;joints={};renderer;scene=new gr;camera=new kt(Tu,1,0.05,60);controls;person;groups={};rig;links=[];flight=null;posed="";last=0;muscles=0;glow=0;musclesGoal=0;glowGoal=0;constructor(e,t,n,i){this.bodyPack=n;this.pack=i;this.rig=_u(t,i.meta),this.renderer=new qo({canvas:e,antialias:!0,powerPreference:"high-performance"}),this.renderer.setPixelRatio(Math.min(devicePixelRatio,2)),this.renderer.toneMapping=cs,this.renderer.shadowMap.enabled=!0,this.renderer.shadowMap.type=ri,this.controls=new el(this.camera,e),Object.assign(this.controls,{enableDamping:!0,dampingFactor:0.08,enablePan:!1,minDistance:0.8,maxDistance:7.5,minPolarAngle:0.25,maxPolarAngle:1.56,rotateSpeed:0.7}),this.controls.addEventListener("start",()=>{this.flight=null,this.onTouch?.()}),this.addGym(),this.addLights(),this.person=new sl(n,i,(s,r)=>this.picture(n,s,r)),this.scene.add(this.person.group),this.addMachine()}showMuscles(e){this.musclesGoal=e?1:0}showControls(e){this.glowGoal=e?1:0}set effort(e){bi.effort.value.fromArray([...e,0,0,0].slice(0,4))}pose(e,t){let n=`${e.toFixed(5)} ${t.toFixed(5)} ${this.person.bare}`;if(n===this.posed)return;this.posed=n,this.joints=this.person.pose(this.rig.mix(e,t)),this.rig.move(this.groups,e,t,this.joints,this.pack.meta);for(let{from:i,to:s,mesh:r}of this.links)r_(r,this.pointAt(i),this.pointAt(s))}look(e,t,n){let i=Math.tan(Tu/2*(Math.PI/180)),s=Math.max(e.width/2/(i*this.camera.aspect),e.height/2/(i*t)),r=e.around*Math.PI/180,a=e.above*Math.PI/180,o=new D(...e.target),l=new D(Math.sin(r)*Math.cos(a),Math.sin(a),Math.cos(r)*Math.cos(a)).multiplyScalar(s).add(o);if(n){this.flight={from:this.camera.position.clone(),fromTarget:this.controls.target.clone(),to:l,toTarget:o,start:performance.now(),duration:n};return}this.flight=null,this.camera.position.copy(l),this.controls.target.copy(o),this.controls.update()}resize(e,t,n){this.renderer.setSize(e,t,!1),this.camera.aspect=e/t,this.camera.setViewOffset(e,t,0,n/2,e,t),this.camera.updateProjectionMatrix()}render(e){let t=Math.min(0.25,(e-this.last)/1000);if(this.last=e,this.flight)this.fly(this.flight,e);if(this.muscles+=(this.musclesGoal-this.muscles)*(1-Math.exp(-7.5*t)),Math.abs(this.musclesGoal-this.muscles)<0.004)this.muscles=this.musclesGoal;this.glow+=(this.glowGoal-this.glow)*(1-Math.exp(-6*t)),bi.muscles.value=this.muscles,bi.glow.value=this.glow*(0.35+0.3*Math.sin(e/260)),this.person.sheen=1-this.muscles;let n=this.muscles>0.02;if(this.person.bare!==n)this.person.bare=n;this.controls.update(),this.renderer.render(this.scene,this.camera)}pointAt(e){return xu(e,this.joints,this.pack.meta)}project(e,t,n){let i=new D(...e).project(this.camera);return[(i.x*0.5+0.5)*t,(-i.y*0.5+0.5)*n]}fly(e,t){let n=Ls(Math.min(1,(t-e.start)/e.duration)),i=new Fn().setFromVector3(e.from.clone().sub(e.fromTarget)),s=new Fn().setFromVector3(e.to.clone().sub(e.toTarget)),r=s.theta-i.theta-Math.PI*2*Math.round((s.theta-i.theta)/(Math.PI*2));if(this.controls.target.lerpVectors(e.fromTarget,e.toTarget,n),this.camera.position.setFromSpherical(new Fn(i.radius+(s.radius-i.radius)*n,i.phi+(s.phi-i.phi)*n,i.theta+r*n)).add(this.controls.target),n>=1)this.flight=null}picture(e,t,n,i=!0){let s=new Tr().load(e.picture(t));return s.colorSpace=n?fr:Un,s.flipY=i,s.anisotropy=8,s}addGym(){this.scene.background=new Fe(3421236);let[e,t]=this.bodyPack.shape("env"),n=this.bodyPack.array("env"),i=new Uint16Array(n.length),s=t*4;for(let l=0;l<e;l++)i.set(n.subarray((e-1-l)*s,(e-l)*s),l*s);let r=new qi(i,t,e,pn,en,li);r.minFilter=r.magFilter=zt,r.needsUpdate=!0;let a=new Ji(this.renderer);this.scene.environment=a.fromEquirectangular(r).texture,this.scene.environmentRotation.y=Au,this.scene.environmentIntensity=0.82,a.dispose();let o=new Nt(new $i(20,64,40,0,Math.PI*2,0,Math.PI*1240/2048),new _s({map:this.picture(this.bodyPack,"back",!0),side:Dt,toneMapped:!1,depthWrite:!1}));o.scale.x=-1,o.rotation.y=Au+Math.PI+1.8,o.position.y=1.25,o.renderOrder=-2,this.scene.add(o)}addLights(){let e=new Zi(16774377,2.15);e.position.set(2.2,4.2,2.6),e.target.position.set(0,0.6,0.1),e.castShadow=!0,e.shadow.mapSize.set(2048,2048),Object.assign(e.shadow.camera,{left:-1.7,right:1.7,top:1.8,bottom:-1.5,near:0.5,far:9}),e.shadow.bias=-0.0004,e.shadow.normalBias=0.012,e.shadow.radius=5;let t=new Zi(15002613,1.5);t.position.set(-3,2.6,-2.6);let n=new Zi(16769740,0.35);n.position.set(3,0.8,-1.5),this.scene.add(e,e.target,t,n)}addMachine(){let e=new il;if(this.addParts("machine",e,this.scene),this.rig.dumbbells)for(let n of["dbL","dbR"]){let i=new dn;this.addParts("dumbbell",e,i),this.groups[n]=i,this.scene.add(i)}this.addLinks(e);let t=new Nt(new pi(12,12),Eu(this.picture(this.pack,"floor",!1,!1)));t.rotation.x=-Math.PI/2,t.receiveShadow=!0,t.renderOrder=-1,this.scene.add(t)}addLinks(e){let t=new qi(new Uint8Array([255,255,255,255]),1,1);t.needsUpdate=!0;for(let[n,i,s,r]of this.pack.meta.grid?.links??[]){let a=e.make(r,t),o=(l)=>{l.setAttribute("aShadeUv",new ft(new Float32Array(l.getAttribute("position").count*2),2));let c=new Nt(l,a);return c.castShadow=c.receiveShadow=!0,this.scene.add(c),c};if(this.links.push({from:n,to:i,mesh:o(new xs(s,s,1,16,1,!0))}),s>0.008)for(let l of[n,i])this.links.push({from:l,to:l,mesh:o(new $i(s,16,12))})}}addParts(e,t,n){let i=this.picture(this.pack,e,!1),s={};for(let r of this.pack.meta.parts[e]){let[a,o]=r.split("|"),l=(m)=>this.pack.array(`${e}|${r}|${m}`),c=l("p"),h=Float32Array.from(l("n"),(m)=>m/127),u=new Gt;u.setAttribute("position",new ft(c,3)),u.setAttribute("normal",new ft(h,3)),u.setAttribute("uv",new ft(a_(c,h),2)),u.setAttribute("aShadeUv",new ft(l("u"),2)),u.setIndex(new ft(l("i"),1));let d=new Nt(u,t.make(o,i));if(d.castShadow=d.receiveShadow=!0,!s[a])s[a]=new dn,n.add(s[a]);s[a].add(d)}if(e==="machine")Object.assign(this.groups,s)}}var s_=new D(0,1,0);function r_(e,t,n){let[i,s]=[new D(...t),new D(...n)],r=s.clone().sub(i),a=r.length();if(e.position.copy(i).add(s).multiplyScalar(0.5),a<0.000001)return;e.scale.set(1,a,1),e.quaternion.setFromUnitVectors(s_,r.divideScalar(a))}function a_(e,t){let n=new Float32Array(e.length/3*2);for(let i=0;i<n.length/2;i++){let[s,r,a]=[0,1,2].map((h)=>Math.abs(t[i*3+h])),[o,l,c]=[0,1,2].map((h)=>e[i*3+h]);n[i*2]=(s>r&&s>a?c:o)*4,n[i*2+1]=(r>s&&r>a?c:l)*4}return n}function Ru(e){return new Promise((t,n)=>{let i=document.createElement("script");i.src=`exercise-3d-${e}.js`,i.onload=()=>t(),i.onerror=()=>n(Error(`${i.src} is missing`)),document.head.append(i)})}var o_=()=>new Promise((e)=>setTimeout(e));async function l_({id:e,language:t}){let n=$l(t),i=document.getElementById("loading");document.documentElement.lang=t,i.querySelector("span").textContent=n.loading;let s=async(r)=>{i.querySelector("i").style.transform=`scaleX(${r})`,await o_()};try{await Promise.all([Ru("body"),Ru(e)]),await s(0.3);let r=window.nuoPacks,[a,o]=await Promise.all([ts.open(r.body),ts.open(r[e])]);delete window.nuoPacks,await s(0.6);let l=new rl(document.querySelector("#stage"),e,a,o);await s(0.9);let c=new Ko(l,Yl(e,t),o.meta,n),h=(u)=>{c.frame(u),requestAnimationFrame(h)};requestAnimationFrame((u)=>{h(u),i.classList.add("done"),document.body.dataset.ready="true"})}catch(r){console.error(r),i.innerHTML=`<span>${n.failed}</span>`}}function c_(){let[e,t]=location.hash.slice(1).split(",");return{id:e||"leg-press",language:t||"fr"}}l_(window.nuoExercise??c_());})();
