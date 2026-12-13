@ Keys. Copy written pitches into scratch bytes 8..10. The host supplies
@ sorted input. Only run the existing selector on distinct close triads.
play:
push {r4, lr}
mov r8, r0
ldrb.w r9, [r5]
add.w r10, r5, #8
ldrb r0, [r4, #3]
ldrb r1, [r4, #4]
ldrb r2, [r4, #5]
strb r0, [r5, #8]
strb r1, [r5, #9]
strb r2, [r5, #10]
cmp r8, #3
bne reconcile
cmp r9, #3
bne reconcile
cmp r0, r1
beq reconcile
cmp r1, r2
beq reconcile
subs r2, r2, r0
cmp r2, #12
bhs reconcile

@ Held order is attack order. Sort only a copy for the distance metric.
ldrb r0, [r5, #2]
ldrb r1, [r5, #3]
ldrb r2, [r5, #4]
cmp r0, r1
ittt hi
movhi r3, r1
movhi r1, r0
movhi r0, r3
cmp r1, r2
ittt hi
movhi r3, r2
movhi r2, r1
movhi r1, r3
cmp r0, r1
ittt hi
movhi r3, r1
movhi r1, r0
movhi r0, r3
strb r0, [r5, #12]
strb r1, [r5, #13]
strb r2, [r5, #14]
mov r0, r10
adds r1, r5, #12
bl nearest
str r0, [r5, #8]

@ Consume at most one new pitch per held voice. Compact survivors in
@ place behind the read cursor. Pitch zero is valid, 255 means consumed.
reconcile:
adds r0, r5, #2
mov r1, r0
old_voice:
cmp r9, #0
beq pending
subs.w r9, r9, #1
ldrb r2, [r0], #1
ldrb r3, [r4, #2]
cmp r3, #0
beq note_off
movs r3, #0
match_pitch:
ldrb.w r12, [r10, r3]
cmp r12, r2
beq keep
adds r3, #1
cmp r3, r8
blo match_pitch
note_off:
strh r7, [r6]
strb r2, [r6, #2]
movs r3, #0
strb r3, [r6, #3]
adds r6, #4
b old_voice
keep:
strb r2, [r1], #1
mov.w r12, #255
strb.w r12, [r10, r3]
b old_voice

pending:
movs r3, #0
ldrb r0, [r4, #6]
new_voice:
ldrb.w r2, [r10, r3]
cmp r2, #255
beq consumed
strb r2, [r1], #1
strh r7, [r6]
strb r2, [r6, #2]
strb r0, [r6, #3]
adds r6, #4
consumed:
adds r3, #1
cmp r3, r8
blo new_voice
strb.w r8, [r5]
pop {r4, pc}

nearest:
