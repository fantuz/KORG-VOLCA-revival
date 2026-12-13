@ Three oscillator states, one MIDI clock. A group shares the same
@ read-only sequence, never a gate. r7 tags note records with VCO 1..3.
init_voices:
str r7, [r5, #32]
str r7, [r5, #48]
str r7, [r5, #64]
bx lr

stop_voices:
movs r0, #7
b quiet
apply_mutes:
ldrb.w r0, [r11, #5]
quiet:
push {r5, r7, r8, lr}
mov r8, r0
adds r5, #32
quiet_next:
adds r7, #1
lsrs.w r8, r8, #1
bcc skip_voice
bl release_all
skip_voice:
adds r5, #16
cmp r7, #3
blo quiet_next
pop {r5, r7, r8, pc}

performance_clock:
movs r2, #6
udiv r10, r0, r2
mls r9, r10, r2, r0
adds r5, #32
lane:
adds r7, #1
cmp r9, #0
bne gate_tick

@ Descriptor at header + 8 + 4 * (vco - 1): 16-bit table offset and count.
add.w r4, r11, r7, lsl #2
ldrh r2, [r4, #6]
ldrh r4, [r4, #4]
udiv r3, r10, r2
mls r0, r3, r2, r10
add r4, r11
add.w r4, r4, r0, lsl #3

@ Trace positions even when a VCO is muted. The player never loses phase.
movw r1, #0x5000
ldr r2, [r1, #24]
strh r7, [r2]
ldrb r0, [r4, #7]
strh r0, [r2, #2]
str.w r10, [r2, #4]
adds r3, #1
str r3, [r2, #8]
adds r2, #12
str r2, [r1, #24]
ldrb.w r0, [r11, #5]
lsrs r0, r7
bcs lane_done
ldrb r0, [r4]
cmp r0, #4
beq lane_off
bl play
ldrb r0, [r4, #1]
strb r0, [r5, #1]
b lane_done

gate_tick:
ldrb r0, [r5, #1]
cmp r0, #0
beq lane_done
subs r0, #1
strb r0, [r5, #1]
bne lane_done
lane_off:
bl release_all
lane_done:
adds r5, #16
cmp r7, #3
blo lane
movw r5, #0x5000
movs r7, #0
b consume
