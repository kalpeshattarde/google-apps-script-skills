/**
 * DocMergeEngine.gs — Reusable template merge engine for Google Docs and Google Slides.
 * Clones template files, performs dynamic {{placeholder}} substitutions, converts to PDF,
 * and organizes exports in Google Drive.
 */

var DocMergeEngine = (function() {
  'use strict';

  function getFolder_(folderId) {
    if (folderId) {
      try {
        return DriveApp.getFolderById(folderId);
      } catch (e) {
        Logger.log('DocMergeEngine: Could not open folder ' + folderId + ', falling back to root.');
      }
    }
    return DriveApp.getRootFolder();
  }

  return {
    /**
     * Merge data dictionary into a Google Doc template.
     * @param {string} templateId - Google Doc file ID.
     * @param {Object} data - Key-value replacements for {{Key}}.
     * @param {Object} [opts] - Options: title, folderId, asPdf, keepDoc.
     * @returns {Object} { docId, docUrl, pdfFile, pdfUrl, pdfBlob }
     */
    mergeDocument: function(templateId, data, opts) {
      opts = opts || {};
      var templateFile = DriveApp.getFileById(templateId);
      var folder = getFolder_(opts.folderId);
      var fileName = opts.title || ('Merged_' + templateFile.getName() + '_' + Date.now());

      // 1. Make a copy of the template
      var copyFile = templateFile.makeCopy(fileName, folder);
      var copyId = copyFile.getId();

      // 2. Open copy and perform placeholder replacements
      var doc = DocumentApp.openById(copyId);
      var body = doc.getBody();

      for (var key in data) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          var placeholder = '{{' + key + '}}';
          var val = data[key] == null ? '' : String(data[key]);
          body.replaceText(placeholder, val);
        }
      }

      // Also replace in header and footer if present
      var header = doc.getHeader();
      if (header) {
        for (var hKey in data) {
          if (Object.prototype.hasOwnProperty.call(data, hKey)) {
            header.replaceText('{{' + hKey + '}}', data[hKey] == null ? '' : String(data[hKey]));
          }
        }
      }

      var footer = doc.getFooter();
      if (footer) {
        for (var fKey in data) {
          if (Object.prototype.hasOwnProperty.call(data, fKey)) {
            footer.replaceText('{{' + fKey + '}}', data[fKey] == null ? '' : String(data[fKey]));
          }
        }
      }

      doc.saveAndClose();

      var result = {
        docId: copyId,
        docUrl: copyFile.getUrl(),
        name: fileName
      };

      // 3. Export as PDF if requested
      if (opts.asPdf !== false) {
        var pdfBlob = copyFile.getAs(MimeType.PDF).setName(fileName + '.pdf');
        var pdfFile = folder.createFile(pdfBlob);
        result.pdfFile = pdfFile;
        result.pdfId = pdfFile.getId();
        result.pdfUrl = pdfFile.getUrl();
        result.pdfBlob = pdfBlob;

        // Clean up working Doc copy unless user specifically wants both
        if (opts.keepDoc === false) {
          copyFile.setTrashed(true);
          result.docId = null;
          result.docUrl = null;
        }
      }

      return result;
    },

    /**
     * Merge data dictionary into a Google Slides presentation (e.g. certificates, badges).
     * @param {string} templateId - Google Slides file ID.
     * @param {Object} data - Key-value replacements for {{Key}}.
     * @param {Object} [opts] - Options: title, folderId, asPdf, keepPresentation.
     * @returns {Object} { presentationId, presentationUrl, pdfFile, pdfUrl, pdfBlob }
     */
    mergeSlide: function(templateId, data, opts) {
      opts = opts || {};
      var templateFile = DriveApp.getFileById(templateId);
      var folder = getFolder_(opts.folderId);
      var fileName = opts.title || ('Merged_' + templateFile.getName() + '_' + Date.now());

      var copyFile = templateFile.makeCopy(fileName, folder);
      var copyId = copyFile.getId();

      var pres = SlidesApp.openById(copyId);
      var slides = pres.getSlides();

      slides.forEach(function(slide) {
        for (var key in data) {
          if (Object.prototype.hasOwnProperty.call(data, key)) {
            var placeholder = '{{' + key + '}}';
            var val = data[key] == null ? '' : String(data[key]);
            slide.replaceAllText(placeholder, val);
          }
        }
      });

      pres.saveAndClose();

      var result = {
        presentationId: copyId,
        presentationUrl: copyFile.getUrl(),
        name: fileName
      };

      if (opts.asPdf !== false) {
        var pdfBlob = copyFile.getAs(MimeType.PDF).setName(fileName + '.pdf');
        var pdfFile = folder.createFile(pdfBlob);
        result.pdfFile = pdfFile;
        result.pdfId = pdfFile.getId();
        result.pdfUrl = pdfFile.getUrl();
        result.pdfBlob = pdfBlob;

        if (opts.keepPresentation === false) {
          copyFile.setTrashed(true);
          result.presentationId = null;
          result.presentationUrl = null;
        }
      }

      return result;
    }
  };
})();

