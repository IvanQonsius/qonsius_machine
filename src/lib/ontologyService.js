// lib/ontologyService.js
import prisma from '../../lib/prisma'

export function listConceptsForUser(userId) {
  return prisma.concept.findMany({
    where: { conceptOwnerId: userId },
    include: {
      parentRelations: { include: { parent: true, child: true } },
      childRelations: { include: { child: true, parent: true } },
    },
  })
}

export function createConceptForUser(userId, data) {
  return prisma.concept.create({
    data: { ...data, conceptOwnerId: userId },
    include: {
      parentRelations: { include: { parent: true, child: true } },
      childRelations: { include: { child: true, parent: true } },
    },
  })
}

export function updateConcept(id, data) {
  return prisma.concept.update({
    where: { id },
    data,
    include: {
      parentRelations: { include: { parent: true, child: true } },
      childRelations: { include: { child: true, parent: true } },
    },
  })
}

export function deleteConcept(id) {
  return prisma.$transaction([
    prisma.conceptRelation.deleteMany({
      where: {
        OR: [{ parentId: id }, { childId: id }],
      },
    }),
    prisma.concept.delete({
      where: { id },
    }),
  ])
}

async function ensureConceptsOwned(userId, ids) {
  const concepts = await prisma.concept.findMany({
    where: { id: { in: ids }, conceptOwnerId: userId },
    select: { id: true },
  })
  if (concepts.length !== ids.length) {
    throw new Error('One or more concepts not found for user.')
  }
}

async function hasPath(userId, fromId, toId) {
  const visited = new Set([fromId])
  let frontier = [fromId]

  while (frontier.length > 0) {
    const relations = await prisma.conceptRelation.findMany({
      where: {
        parentId: { in: frontier },
        parent: { conceptOwnerId: userId },
      },
      select: { childId: true },
    })
    const next = []
    for (const relation of relations) {
      if (relation.childId === toId) {
        return true
      }
      if (!visited.has(relation.childId)) {
        visited.add(relation.childId)
        next.push(relation.childId)
      }
    }
    frontier = next
  }

  return false
}

export async function addParent(userId, parentId, childId) {
  if (parentId === childId) {
    throw new Error('Parent and child cannot be the same concept.')
  }

  await ensureConceptsOwned(userId, [parentId, childId])

  const createsCycle = await hasPath(userId, childId, parentId)
  if (createsCycle) {
    throw new Error('Adding this parent would create a cycle.')
  }

  return prisma.conceptRelation.create({
    data: { parentId, childId },
    include: {
      parent: true,
      child: true,
    },
  })
}

export async function removeParent(userId, parentId, childId) {
  await ensureConceptsOwned(userId, [parentId, childId])
  const relation = await prisma.conceptRelation.findFirst({
    where: {
      parentId,
      childId,
      parent: { conceptOwnerId: userId },
      child: { conceptOwnerId: userId },
    },
    select: { id: true },
  })
  if (!relation) {
    throw new Error('Relation not found.')
  }
  return prisma.conceptRelation.delete({
    where: { id: relation.id },
  })
}



