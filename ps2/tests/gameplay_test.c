#include <assert.h>
#include <stdio.h>
#include "../src/gameplay.h"

static void press(GameState *game, unsigned int input)
{
    game_update(game, input);
    game_update(game, 0);
}

static void test_attacks_rewards_and_level_up(void)
{
    GameState game;
    int i;
    game_init(&game);
    game.player_x = 300.0f;
    game.enemies[0].x = 390.0f;
    game.enemies[1].x = 390.0f;
    game.enemies[2].x = 390.0f;
    for (i = 0; i < 3; ++i) {
        int hit;
        for (hit = 0; hit < 3; ++hit) {
            game.attack_cooldown = 0;
            press(&game, GAME_INPUT_ATTACK);
        }
    }
    assert(game.enemies[0].active == 0);
    assert(game.enemies[1].active == 0);
    assert(game.enemies[2].active == 0);
    assert(game.kills == 3);
    assert(game.gold == 120);
    assert(game.level == 2);
    assert(game.xp == 5);
    assert(game.max_hp == 112);
}

static void test_potion_is_limited_and_restores_health(void)
{
    GameState game;
    game_init(&game);
    game.hp = 50;
    press(&game, GAME_INPUT_POTION);
    assert(game.hp == 90);
    assert(game.potions == 2);
    game.hp = 50;
    game.previous_input = GAME_INPUT_POTION;
    game_update(&game, GAME_INPUT_POTION);
    assert(game.hp == 50);
    assert(game.potions == 2);
}

static void test_dodge_moves_and_grants_invulnerability(void)
{
    GameState game;
    game_init(&game);
    press(&game, GAME_INPUT_DODGE);
    assert(game.player_x == 174.0f);
    assert(game.invulnerable > 0);
    assert(game.dodge_cooldown > 0);
}

static void test_enemy_damage_and_restart(void)
{
    GameState game;
    int i;
    game_init(&game);
    for (i = 0; i < GAME_ENEMY_COUNT; ++i) game.enemies[i].active = 0;
    game.enemies[0].active = 1;
    game.enemies[0].x = game.player_x;
    game_update(&game, 0);
    assert(game.hp == 90);

    game.hp = 0;
    game.game_over = 1;
    game.previous_input = 0;
    game_update(&game, GAME_INPUT_RESTART);
    assert(game.game_over == 0);
    assert(game.hp == 100);
    assert(game.kills == 0);
}

int main(void)
{
    test_attacks_rewards_and_level_up();
    test_potion_is_limited_and_restores_health();
    test_dodge_moves_and_grants_invulnerability();
    test_enemy_damage_and_restart();
    puts("PS2 gameplay tests passed");
    return 0;
}
