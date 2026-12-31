# Children of the Great Tree

Color: dark green

Gameplay: **Magic** - To cast great spells that are unrivaled by the others.

## Lore
For thousands of years, the Great Tree has stood while insects and lesser creatures roamed its dirt and roots. It provided for them and kept them safe within its ever-expanding roots. Some of its branches, infused with magical energies, slowly became sentient. In symbiosis with the Great Tree, its offshoots cared for each other. The Great Tree provides them with protection and mana, and its Children maintain the vines and roots and deal with any threats that may harm the Tree and its vast network of roots.

But as time passed, some of the lesser creatures of the world strayed away from its roots into the wider world. And the ruthless wider world corrupted them, turning them into vile beings of war and flame. They turned against the hand that once fed them, cutting and burning down the roots of the Great Tree. Although it did not know war and destruction, it did know growth and creation. It used the only way it knew how to defend itself: expanding its roots further and further until there was no more room for the destroyers.

# Starting setup

// Each faction also claims their faction effect cards, faction building blueprint.
// These tables are the setup source of truth. See README.md: Editing Kin starting setups.

| Step | Building | Location | Terrain | Adjacent terrain | River | Minimum distance | Road to | Road length | Dedication | Placement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tree | the-great-tree | world | forest | - | no | 0 | - | 0 | no | choose |
| university | university | tree | - | - | no | 0 | - | 0 | no | choose |
| mage-college | mage-college | tree | - | - | no | 0 | - | 0 | no | choose |

| Army count | Strength | Location |
| --- | --- | --- |
| 1 | 1 | tree |

**Technologies**
- Claim the following technologies: Mage College Construction.

# Faction building Blueprint

## The Great Tree | building blueprint | ⬢ | 🌳
> Resource cost: Free at setup
> Build Power cost: Cannot be built
> Garrison: 6
> Build conditions: Must be placed on a forest. Starting building only.
> Effects: Produces 1 mana. Any number of Mage Colleges and one University can be built inside it, but no other buildings. Its ownership cannot be transferred by any means, including combat.


# Faction Effects

## Rootwalkers | effect card | core faction ability
> Moving from [[forest]] to forest costs ½.
// Condition: Army is standing on forest.
// Trigger: Move, when calculating tile speed cost.
// Effect: The tile speed cost for moving to forest is set to ½.

## Woodkin | effect card
> You can [[Build]] [[villages]] on [[forest]]s as if they were [[plains]].
// Condition: You are building a village
// Trigger: Build, when checking the Building Conditions.
// Effect: Add forest to the allowed tiles for this Building selection.

## Seedling Villages | effect card
> [[Build]]ing a [[village]] on a [[forest]] has no resource cost if the village is attached to [[The Great Tree]].
// Condition: You are building a village on a forest tile, and the village is attached to the Great Tree.
// Trigger: Build, when determining the resource cost.
// Effect: The resource cost for building the village is 0.

## Mana Affluent | effect card
> When someone [[Explore]]s a [[warp]], gain 1 [[mana]].
// Trigger: Explore, when a warp is discovered.
// Effect: Gain 1 mana.

# Characters

## Leavavel | Leafiest of Leafs | Expansion | 1 power
> ↷ Overgrowth
> Short description: [2 [[mana]]]: Convert X [[lumber]] into X [[gold]], [[stone]], or [[food]].
> Condition: You have at least 1 lumber.
> Trigger: Click this ability ruletext.
> On Trigger: Choose betweem gold, stone, food. Choose a number.
> Payment: Pay 2 mana. pay x lumber. Tap this character
> Effect: Gain x of the selected resource type.

## Maprassil | Divine Guardian | Discovery | 2 power
> ↷ Rejuvenation
> Short description: [2 [[mana]]]: Add 1 [[strength]] to an [[army]] standing on a [[forest]] or [[The Great Tree]].
> Condition: There is an army standing on a forest or The Great Tree.
> Trigger: Click this ability ruletext.
> On Trigger: Select an army standing on a forest or The Great Tree.
> Payment: Pay 2 mana. Tap this character.
> Effect: Add 1 strength to the selected army.
> Extra Rules: A forest with a tile building on it does not count as a forest. The Great Tree is the exception: it counts as a forest for this ability.

## Daegobark | Of Thickened Bark | Control | 2 power
> ◫ Gathering Bark
> Short description: You may pay [[mana]] instead of [[food]] when recruiting [[army]] strength.
> Condition: You are recruiting army strength and have enough mana to pay instead of food.
> Trigger: Recruit, before the Payment step.
> On Trigger: Choose whether to pay mana instead of food.
> Effect: You may pay mana instead of food when recruiting army strength. The mana paid is equal to the food that would be paid.

## Birchawe | Tender of the Grove | Expansion | 3 power
> ↷ Nature’s Splendour
> Short description: [2 [[mana]]]: Choose an [[ability]] belonging to a [[character]] in another player’s [[court]]. Until the end of the [[round]], this character loses this ability and gains the ability of the chosen character. This character does not [[tap]], but your turn ends.
> Condition: Another player has a character in their court with an ability.
> Trigger: Click this ability ruletext.
> On Trigger: Select a character in another player’s court.
> Payment: Pay 2 mana. This character does not tap.
> Effect: Until the end of the round, this character has the chosen ability. The chosen character keeps it too. If the ability sets the power of its character, count what you have yourself at the moment you use this. Your turn ends.

## Yewanna | Vines of the Elder | Discovery | 2 power
> ↷ Moving Forest
> Short description: [2 [[mana]]]: Swap an adjacent [[unbuilt]] armiless forest with an adjacent tile.
> Condition: There are two adjacent unbuilt tiles with no army on them, at least one of which is a forest.
> Trigger: Click this ability ruletext.
> On Trigger: Select an unbuilt tile that is a forest. select an adjacent tile that is not an ocean.
> Payment: Pay 2 mana. Tap this character.
> Effect: Swap the selected tiles.

## Thorngast | Ancient Protector | Control | 0 power
> ◫ Shield of Thorns
> Short description: When declaring [[Battle]] with this [[character]], add 3 [[hits]] to your dice results.
> Condition: This character is used as an attacking general in a Battle
> Trigger: Battle, before the Resolve Dice step.
> Effect: Add 3 hits to your dice results.