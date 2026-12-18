const fs = op.require("fs");

const paths = op.patch.config.paths || {};

const outHome = op.outString("Home", paths.home);
const outDownloads = op.outString("Downloads", paths.downloads);
const outDocuments = op.outString("Documents", paths.documents);
const outDesktop = op.outString("Desktop", paths.desktop);
const outExe = op.outString("Exe", paths.exe);
const outPatch = op.outString("Patch", paths.patchPath);

outHome.ignoreValueSerialize = true;
outDownloads.ignoreValueSerialize = true;
outDocuments.ignoreValueSerialize = true;
outDesktop.ignoreValueSerialize = true;
outExe.ignoreValueSerialize = true;
outPatch.ignoreValueSerialize = true;
