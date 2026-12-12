@ Volca Bass 1.02 sequencer, entered from 0x5194 after stock tie handling.
@ r3 = sounding pitch, r5 = sequencer, r7 = step, r10 = pattern.
@ r11 is zero for an unbroken slide and nonzero for a new attack.
@ Return pitch in r3 so the original code saves the correct Note Off key.
push {r4, r6, r7, lr}
mov r4, r3
movs r6, #0
ldrb.w r0, [r5, #0x7f]
cmp r0, #255
beq send
cmp r11, #0
bne detach
cmp r0, r4
beq detach
movs r6, #1
b send
detach:
bl #0x4c4c

send:
@ Same two transmit gates and selected channel as the stock Note On path.
movw r0, #0x790
movt r0, #0x2000
ldrb r0, [r0]
.if GROOVE
cbz r0, finish
.else
cmp r0, #0
beq finish
.endif
movw r0, #0x436
movt r0, #0x2000
ldrb r0, [r0]
.if GROOVE
cbz r0, finish
.else
cmp r0, #0
beq finish
.endif
bl #0x9c4
orr r0, r0, #0x90
bl #0x1bcc
and r0, r4, #127
bl #0x1bcc
add.w r0, r10, r7
ldrb.w r0, [r0, #0xd0]
@ Zero would be a Note Off. Route missing data through the full-level rule.
subs r1, r0, #1
cmp r1, #126
.if GROOVE
@ Keep 1..126 intact. Shape full-level or missing velocities only.
blo velocity_ok
movs r0, #127
ldrb.w r1, [r5, #0x60]
cbnz r1, velocity_ok
movw r1, #0x4949
lsrs r1, r7
lsrs r1, #1
bcs velocity_ok
movs r0, #88
.else
bls velocity_ok
movs r0, #127
.endif
velocity_ok:
bl #0x1bcc
finish:
cmp r6, #0
beq return_pitch
bl #0x4c4c
return_pitch:
mov r3, r4
pop {r4, r6, r7, pc}
