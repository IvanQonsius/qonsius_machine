-- CreateTable
CREATE TABLE "ConceptRelation" (
    "id" SERIAL NOT NULL,
    "parentId" TEXT NOT NULL,
    "childId" TEXT NOT NULL,

    CONSTRAINT "ConceptRelation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ConceptRelation_parentId_idx" ON "ConceptRelation"("parentId");

-- CreateIndex
CREATE INDEX "ConceptRelation_childId_idx" ON "ConceptRelation"("childId");

-- CreateIndex
CREATE UNIQUE INDEX "ConceptRelation_parentId_childId_key" ON "ConceptRelation"("parentId", "childId");

-- AddForeignKey
ALTER TABLE "ConceptRelation" ADD CONSTRAINT "ConceptRelation_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Concept"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConceptRelation" ADD CONSTRAINT "ConceptRelation_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Concept"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
